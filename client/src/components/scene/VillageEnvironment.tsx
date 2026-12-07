import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { GameEventVisualTheme } from '../../types/game';
import {
  cloneNormalizedGlb,
  MODEL_PATHS,
  ModelErrorBoundary,
} from './glbModels';
import { WerewolfModel3D } from './WerewolfModel3D';

export interface VillageEnvironmentProps {
  isNight: boolean;
  playerCount: number;
  activeEventTheme?: GameEventVisualTheme | null;
  reducedMotion?: boolean;
  isMobile?: boolean;
}

interface StoneData {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

interface TreeData {
  position: [number, number, number];
  rotationY: number;
  scale: number;
  shadeIndex: number;
}

interface GrassData {
  position: [number, number, number];
  rotationY: number;
  scaleXZ: number;
  scaleY: number;
  shadeIndex: number;
}

interface CabinData {
  position: [number, number, number];
  rotationY: number;
  scale: number;
  wallColor: string;
  roofColor: string;
}

interface EmberData {
  phase: number;
  speed: number;
  maxHeight: number;
  driftRadius: number;
  driftSpeed: number;
  angleOffset: number;
  baseScale: number;
}

const DAY_BG_COLOR = new THREE.Color('#453560');
const NIGHT_BG_COLOR = new THREE.Color('#070b1a');
const DAY_FOG_COLOR = new THREE.Color('#4c3a69');
const NIGHT_FOG_COLOR = new THREE.Color('#0a1128');
const DAY_DIR_COLOR = new THREE.Color('#ffd6a5');
const NIGHT_DIR_COLOR = new THREE.Color('#7aa2ff');
const DAY_HEMI_SKY = new THREE.Color('#ffb997');
const NIGHT_HEMI_SKY = new THREE.Color('#1b2a52');
const DAY_HEMI_GROUND = new THREE.Color('#3b2a22');
const NIGHT_HEMI_GROUND = new THREE.Color('#09101d');
const DAY_AMB_COLOR = new THREE.Color('#6a4e77');
const NIGHT_AMB_COLOR = new THREE.Color('#1a2b50');

// Event theme target colors
const BLOOD_BG_COLOR = new THREE.Color('#1c060c');
const BLOOD_FOG_COLOR = new THREE.Color('#300a14');
const BLOOD_DIR_COLOR = new THREE.Color('#f87171');
const BLOOD_MOON_COLOR = new THREE.Color('#fca5a5');
const BLOOD_MOON_EMISSIVE = new THREE.Color('#dc2626');
const BLOOD_HALO_COLOR = new THREE.Color('#ef4444');

const FOG_DAY_COLOR = new THREE.Color('#64748b');
const FOG_NIGHT_COLOR = new THREE.Color('#1e293b');
const FOG_BG_NIGHT = new THREE.Color('#0f172a');

const FULL_MOON_BG = new THREE.Color('#091533');
const FULL_MOON_FOG = new THREE.Color('#102048');
const FULL_MOON_DIR = new THREE.Color('#bae6fd');
const FULL_MOON_COLOR = new THREE.Color('#f0f9ff');
const FULL_MOON_EMISSIVE = new THREE.Color('#93c5fd');
const FULL_MOON_HALO = new THREE.Color('#7dd3fc');

const DEFAULT_MOON_COLOR = new THREE.Color('#e2ecff');
const DEFAULT_MOON_EMISSIVE = new THREE.Color('#b9d2ff');
const DEFAULT_HALO_COLOR = new THREE.Color('#8bb4ff');

const DEFAULT_FIRE_COLOR = new THREE.Color('#ff8c3a');
const BLESSING_FIRE_COLOR = new THREE.Color('#fbbf24');
const GHOST_FOG_COLOR = new THREE.Color('#1e1338');
const SILENCE_BG_COLOR = new THREE.Color('#040714');
const DAWN_FOG_COLOR = new THREE.Color('#6d3b4d');
const PEACE_FOG_COLOR = new THREE.Color('#334e58');
const JUDGMENT_FOG_COLOR = new THREE.Color('#5a3d2b');

const DAY_DIR_POS = new THREE.Vector3(20, 18, 16);
const NIGHT_DIR_POS = new THREE.Vector3(-18, 22, -26);

const PINE_PALETTES: readonly [string, string, string][] = [
  ['#14532d', '#166534', '#15803d'],
  ['#134e2a', '#14532d', '#166534'],
  ['#166534', '#15803d', '#1e7b44'],
];

const GRASS_PALETTES = ['#1e462a', '#245432', '#2b6138', '#1b3f26'];

const CABIN_WALL_COLORS = ['#6b442a', '#784c30', '#5e3b24', '#72472c'];
const CABIN_ROOF_COLORS = ['#3d251e', '#472c22', '#36211b', '#422820'];

const EMBER_COUNT_DESKTOP = 24;
const EMBER_COUNT_MOBILE = 12;
const STAR_COUNT_DESKTOP = 180;
const STAR_COUNT_MOBILE = 90;
const TREE_COUNT = 40;
const GRASS_COUNT = 140;

const WELL_POS: [number, number, number] = [-11.5, 0, -5.5];
const CAULDRON_POS: [number, number, number] = [11.0, 0, -6.2];
const WOLF_KNOLL_POS: [number, number, number] = [-9.5, 0, -11.5];
const WOLF_KNOLL_ROT_Y = Math.atan2(-WOLF_KNOLL_POS[0], -WOLF_KNOLL_POS[2]);

interface GlbBonfireBaseProps {
  ashMatColor?: string;
}

const GlbBonfireBase: React.FC<GlbBonfireBaseProps> = React.memo(() => {
  const gltf = useGLTF(MODEL_PATHS.bonfire_lit);
  const normalized = useMemo(
    () => cloneNormalizedGlb(MODEL_PATHS.bonfire_lit, gltf.scene, 1.05),
    [gltf.scene]
  );

  useLayoutEffect(() => {
    normalized.scene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const matName = (mat?.name || '').toLowerCase();
      // Hide static untinted 'Fire' cone so our animated 3-layer flames & embers shine cleanly
      if (matName === 'fire') {
        mesh.visible = false;
      }
    });
  }, [normalized.scene]);

  return (
    <group scale={[1.55, 1.35, 1.55]}>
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
  );
});

interface GlbVillageHouseProps {
  url: string;
  windowMaterial: THREE.MeshStandardMaterial;
}

const GlbVillageHouse: React.FC<GlbVillageHouseProps> = React.memo(
  ({ url, windowMaterial }) => {
    const gltf = useGLTF(url);
    const normalized = useMemo(
      () => cloneNormalizedGlb(url, gltf.scene, 4.6),
      [url, gltf.scene]
    );

    useLayoutEffect(() => {
      normalized.scene.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const lower = (m.name || '').toLowerCase();
            return lower.includes('window') || lower.includes('glass')
              ? windowMaterial
              : m;
          });
        } else if (mesh.material) {
          const lower = (mesh.material.name || '').toLowerCase();
          if (lower.includes('window') || lower.includes('glass')) {
            mesh.material = windowMaterial;
          }
        }
      });
    }, [normalized.scene, windowMaterial]);

    return (
      <primitive
        object={normalized.scene}
        scale={normalized.scale}
        position={[
          normalized.centerOffsetX,
          normalized.yOffset,
          normalized.centerOffsetZ,
        ]}
      />
    );
  }
);

interface GlbVillagePropProps {
  url: string;
  targetHeight: number;
  soupMaterial?: THREE.MeshStandardMaterial;
  emberMaterial?: THREE.MeshStandardMaterial;
}

const GlbVillageProp: React.FC<GlbVillagePropProps> = React.memo(
  ({ url, targetHeight, soupMaterial, emberMaterial }) => {
    const gltf = useGLTF(url);
    const normalized = useMemo(
      () => cloneNormalizedGlb(url, gltf.scene, targetHeight),
      [url, gltf.scene, targetHeight]
    );

    useLayoutEffect(() => {
      if (!soupMaterial && !emberMaterial) return;
      normalized.scene.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        const mapMat = (m: THREE.Material): THREE.Material => {
          const lower = (m.name || '').toLowerCase();
          if (soupMaterial && lower === 'soup') return soupMaterial;
          if (emberMaterial && lower === 'orange') return emberMaterial;
          return m;
        };
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map(mapMat);
        } else if (mesh.material) {
          mesh.material = mapMat(mesh.material);
        }
      });
    }, [normalized.scene, soupMaterial, emberMaterial]);

    return (
      <primitive
        object={normalized.scene}
        scale={normalized.scale}
        position={[
          normalized.centerOffsetX,
          normalized.yOffset,
          normalized.centerOffsetZ,
        ]}
      />
    );
  }
);

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VillageEnvironmentInner: React.FC<VillageEnvironmentProps> = ({
  isNight,
  playerCount,
  activeEventTheme = null,
  reducedMotion = false,
  isMobile = false,
}) => {
  const { scene } = useThree();
  const emberCount = isMobile ? EMBER_COUNT_MOBILE : EMBER_COUNT_DESKTOP;
  const starCount = isMobile ? STAR_COUNT_MOBILE : STAR_COUNT_DESKTOP;
  const shadowMapSize = isMobile ? 512 : 1024;

  const nightFactorRef = useRef<number>(isNight ? 1 : 0);
  const bgColorRef = useRef<THREE.Color>(
    (isNight ? NIGHT_BG_COLOR : DAY_BG_COLOR).clone()
  );
  const fogRef = useRef<THREE.FogExp2>(
    new THREE.FogExp2(
      isNight ? NIGHT_FOG_COLOR.getHex() : DAY_FOG_COLOR.getHex(),
      isNight ? 0.028 : 0.013
    )
  );

  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const ambLightRef = useRef<THREE.AmbientLight>(null);
  const fireLightRef = useRef<THREE.PointLight>(null);
  const cauldronLightRef = useRef<THREE.PointLight>(null);

  const outerFlameRef = useRef<THREE.Mesh>(null);
  const midFlameRef = useRef<THREE.Mesh>(null);
  const innerFlameRef = useRef<THREE.Mesh>(null);

  const emberMeshRef = useRef<THREE.InstancedMesh>(null);
  const emberDummy = useMemo(() => new THREE.Object3D(), []);

  const trunkInstancedRef = useRef<THREE.InstancedMesh>(null);
  const coneBottomInstancedRef = useRef<THREE.InstancedMesh>(null);
  const coneMidInstancedRef = useRef<THREE.InstancedMesh>(null);
  const coneTopInstancedRef = useRef<THREE.InstancedMesh>(null);
  const grassInstancedRef = useRef<THREE.InstancedMesh>(null);

  const moonGroupRef = useRef<THREE.Group>(null);
  const moonMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const moonHaloMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const starMatRef = useRef<THREE.PointsMaterial>(null);
  const starPointsRef = useRef<THREE.Points>(null);

  const targetBgRef = useRef(new THREE.Color());
  const targetFogRef = useRef(new THREE.Color());
  const targetDirRef = useRef(new THREE.Color());
  const targetFireRef = useRef(new THREE.Color());

  useEffect(() => {
    const prevBackground = scene.background;
    const prevFog = scene.fog;

    scene.background = bgColorRef.current;
    scene.fog = fogRef.current;

    return () => {
      scene.background = prevBackground;
      scene.fog = prevFog;
    };
  }, [scene]);

  const campfireStones = useMemo<StoneData[]>(() => {
    const rand = createSeededRandom(104729);
    const stones: StoneData[] = [];
    const count = 10;
    const radius = 1.05;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const r = radius + (rand() - 0.5) * 0.08;
      const sx = 0.24 + rand() * 0.1;
      const sy = 0.16 + rand() * 0.09;
      const sz = 0.22 + rand() * 0.1;
      stones.push({
        position: [Math.cos(angle) * r, sy * 0.52, Math.sin(angle) * r],
        rotation: [rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5],
        scale: [sx, sy, sz],
      });
    }
    return stones;
  }, []);

  const embers = useMemo<EmberData[]>(() => {
    const rand = createSeededRandom(7331);
    const list: EmberData[] = [];
    for (let i = 0; i < emberCount; i++) {
      list.push({
        phase: i / emberCount + rand() * 0.15,
        speed: 0.2 + rand() * 0.22,
        maxHeight: 2.2 + rand() * 1.7,
        driftRadius: 0.18 + rand() * 0.36,
        driftSpeed: 1.3 + rand() * 1.7,
        angleOffset: rand() * Math.PI * 2,
        baseScale: 0.6 + rand() * 0.72,
      });
    }
    return list;
  }, [emberCount]);

  const cabins = useMemo<CabinData[]>(() => {
    const rand = createSeededRandom(55109);
    const baseAngles = [0.62, 2.15, 3.72, 5.28];

    return baseAngles.map((baseAngle, idx) => {
      const angle = baseAngle + (rand() - 0.5) * 0.18;
      const radius = 15.4 + rand() * 2.4;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const inwardAngle = Math.atan2(-x, -z) + (rand() - 0.5) * 0.18;

      return {
        position: [x, 0, z],
        rotationY: inwardAngle,
        scale: 0.94 + rand() * 0.18,
        wallColor: CABIN_WALL_COLORS[idx % CABIN_WALL_COLORS.length],
        roofColor: CABIN_ROOF_COLORS[idx % CABIN_ROOF_COLORS.length],
      };
    });
  }, []);

  const pineTrees = useMemo<TreeData[]>(() => {
    const rand = createSeededRandom(908213);
    const trees: TreeData[] = [];
    let attempts = 0;
    const maxAttempts = 800;

    while (trees.length < TREE_COUNT && attempts < maxAttempts) {
      attempts++;
      const angle =
        ((trees.length + rand() * 0.85) / TREE_COUNT) * Math.PI * 2 +
        rand() * 0.35;
      const radius = 12.2 + rand() * 13.5;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      let tooCloseToCabin = false;
      for (let i = 0; i < cabins.length; i++) {
        const dx = x - cabins[i].position[0];
        const dz = z - cabins[i].position[2];
        if (dx * dx + dz * dz < 4.5 * 4.5) {
          tooCloseToCabin = true;
          break;
        }
      }
      if (tooCloseToCabin) continue;

      const landmarks: Array<[number, number, number]> = [
        WELL_POS,
        CAULDRON_POS,
        WOLF_KNOLL_POS,
      ];
      let tooCloseToLandmark = false;
      for (let i = 0; i < landmarks.length; i++) {
        const dx = x - landmarks[i][0];
        const dz = z - landmarks[i][2];
        if (dx * dx + dz * dz < 2.9 * 2.9) {
          tooCloseToLandmark = true;
          break;
        }
      }
      if (tooCloseToLandmark) continue;

      let tooCloseToTree = false;
      for (let i = 0; i < trees.length; i++) {
        const dx = x - trees[i].position[0];
        const dz = z - trees[i].position[2];
        if (dx * dx + dz * dz < 2.15 * 2.15) {
          tooCloseToTree = true;
          break;
        }
      }
      if (tooCloseToTree) continue;

      trees.push({
        position: [x, 0, z],
        rotationY: rand() * Math.PI * 2,
        scale: 0.8 + rand() * 0.65,
        shadeIndex: Math.floor(rand() * PINE_PALETTES.length),
      });
    }

    return trees;
  }, [cabins]);

  const grassTufts = useMemo<GrassData[]>(() => {
    const rand = createSeededRandom(44201);
    const tufts: GrassData[] = [];
    let attempts = 0;
    while (tufts.length < GRASS_COUNT && attempts < 1000) {
      attempts++;
      const angle = rand() * Math.PI * 2;
      const radius = 9.7 + rand() * 17.5;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      let nearCabin = false;
      for (let i = 0; i < cabins.length; i++) {
        const dx = x - cabins[i].position[0];
        const dz = z - cabins[i].position[2];
        if (dx * dx + dz * dz < 3.4 * 3.4) {
          nearCabin = true;
          break;
        }
      }
      if (nearCabin) continue;

      const landmarks: Array<[number, number, number]> = [
        WELL_POS,
        CAULDRON_POS,
        WOLF_KNOLL_POS,
      ];
      let nearLandmark = false;
      for (let i = 0; i < landmarks.length; i++) {
        const dx = x - landmarks[i][0];
        const dz = z - landmarks[i][2];
        if (dx * dx + dz * dz < 2.0 * 2.0) {
          nearLandmark = true;
          break;
        }
      }
      if (nearLandmark) continue;

      tufts.push({
        position: [x, 0, z],
        rotationY: rand() * Math.PI * 2,
        scaleXZ: 0.7 + rand() * 0.7,
        scaleY: 0.75 + rand() * 0.85,
        shadeIndex: Math.floor(rand() * GRASS_PALETTES.length),
      });
    }
    return tufts;
  }, [cabins]);

  const starGeometry = useMemo(() => {
    const rand = createSeededRandom(314159);
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const c = new THREE.Color();

    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(0.18 + rand() * 0.82);
      const r = 46 + rand() * 12;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = rand();
      if (tint < 0.25) {
        c.set('#bcd4ff');
      } else if (tint < 0.45) {
        c.set('#ffe8c2');
      } else {
        c.set('#eef4ff');
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  }, [starCount]);

  const sharedGeometries = useMemo(() => {
    return {
      stone: new THREE.DodecahedronGeometry(1, 0),
      log: new THREE.CylinderGeometry(0.11, 0.13, 1.45, 6),
      trunk: new THREE.CylinderGeometry(0.22, 0.34, 1.5, 6),
      coneBottom: new THREE.ConeGeometry(1.55, 2.3, 6),
      coneMid: new THREE.ConeGeometry(1.22, 2.0, 6),
      coneTop: new THREE.ConeGeometry(0.84, 1.75, 6),
      grassTuft: new THREE.ConeGeometry(0.16, 0.42, 4),
      ember: new THREE.OctahedronGeometry(0.052, 0),
      lanternPost: new THREE.BoxGeometry(0.1, 0.95, 0.1),
      lanternArm: new THREE.BoxGeometry(0.1, 0.08, 0.38),
      lanternCap: new THREE.ConeGeometry(0.16, 0.11, 4),
      lanternGlass: new THREE.BoxGeometry(0.16, 0.2, 0.16),
    };
  }, []);

  // Shared emissive window & porch-lantern glass material (fixes detached windowMatRef bug)
  const windowMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#fbbf24',
        emissive: '#fbbf24',
        emissiveIntensity: isNight ? 2.25 : 0.32,
        roughness: 0.3,
        flatShading: true,
        toneMapped: false,
      }),
    []
  );

  const cauldronBrewMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#34d399',
        emissive: '#10b981',
        emissiveIntensity: isNight ? 1.55 : 0.35,
        roughness: 0.25,
        flatShading: true,
        toneMapped: false,
      }),
    []
  );

  const cauldronEmberMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#fb923c',
        emissive: '#f97316',
        emissiveIntensity: isNight ? 1.8 : 0.45,
        roughness: 0.3,
        flatShading: true,
        toneMapped: false,
      }),
    []
  );

  const sharedMaterials = useMemo(() => {
    return {
      pineTrunk: new THREE.MeshStandardMaterial({
        color: '#4a2e1d',
        roughness: 0.95,
        flatShading: true,
      }),
      pineFoliage: new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.87,
        flatShading: true,
      }),
      grass: new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.92,
        flatShading: true,
      }),
      lanternIron: new THREE.MeshStandardMaterial({
        color: '#1e293b',
        roughness: 0.7,
        metalness: 0.35,
        flatShading: true,
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      starGeometry.dispose();
    };
  }, [starGeometry]);

  useEffect(() => {
    return () => {
      Object.values(sharedGeometries).forEach((geo) => geo.dispose());
      windowMaterial.dispose();
      cauldronBrewMaterial.dispose();
      cauldronEmberMaterial.dispose();
      Object.values(sharedMaterials).forEach((mat) => mat.dispose());
    };
  }, [
    sharedGeometries,
    windowMaterial,
    cauldronBrewMaterial,
    cauldronEmberMaterial,
    sharedMaterials,
  ]);

  useEffect(() => {
    const light = dirLightRef.current;
    if (!light) return;
    light.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    if (light.shadow.map) {
      light.shadow.map.dispose();
      light.shadow.map = null;
    }
  }, [shadowMapSize]);

  // Populate 4 InstancedMesh instances for the pine forest
  useLayoutEffect(() => {
    const trunkMesh = trunkInstancedRef.current;
    const botMesh = coneBottomInstancedRef.current;
    const midMesh = coneMidInstancedRef.current;
    const topMesh = coneTopInstancedRef.current;
    if (!trunkMesh || !botMesh || !midMesh || !topMesh) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < pineTrees.length; i++) {
      const tree = pineTrees[i];
      const palette = PINE_PALETTES[tree.shadeIndex];
      const [tx, ty, tz] = tree.position;
      const s = tree.scale;

      dummy.rotation.set(0, tree.rotationY, 0);
      dummy.scale.setScalar(s);

      dummy.position.set(tx, ty + 0.75 * s, tz);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 2.2 * s, tz);
      dummy.updateMatrix();
      botMesh.setMatrixAt(i, dummy.matrix);
      botMesh.setColorAt(i, color.set(palette[0]));

      dummy.position.set(tx, ty + 3.35 * s, tz);
      dummy.updateMatrix();
      midMesh.setMatrixAt(i, dummy.matrix);
      midMesh.setColorAt(i, color.set(palette[1]));

      dummy.position.set(tx, ty + 4.45 * s, tz);
      dummy.updateMatrix();
      topMesh.setMatrixAt(i, dummy.matrix);
      topMesh.setColorAt(i, color.set(palette[2]));
    }

    trunkMesh.instanceMatrix.needsUpdate = true;
    botMesh.instanceMatrix.needsUpdate = true;
    midMesh.instanceMatrix.needsUpdate = true;
    topMesh.instanceMatrix.needsUpdate = true;
    if (botMesh.instanceColor) botMesh.instanceColor.needsUpdate = true;
    if (midMesh.instanceColor) midMesh.instanceColor.needsUpdate = true;
    if (topMesh.instanceColor) topMesh.instanceColor.needsUpdate = true;
  }, [pineTrees]);

  // Populate InstancedMesh for grass tufts
  useLayoutEffect(() => {
    const grassMesh = grassInstancedRef.current;
    if (!grassMesh) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < grassTufts.length; i++) {
      const g = grassTufts[i];
      dummy.position.set(g.position[0], g.scaleY * 0.21, g.position[2]);
      dummy.rotation.set(0, g.rotationY, 0);
      dummy.scale.set(g.scaleXZ, g.scaleY, g.scaleXZ);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);
      grassMesh.setColorAt(i, color.set(GRASS_PALETTES[g.shadeIndex]));
    }

    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  }, [grassTufts]);

  const fireActivity = useMemo(
    () => 0.94 + Math.min(Math.max(playerCount, 0), 20) * 0.012,
    [playerCount]
  );

  useFrame((state, rawDelta) => {
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    const delta = Math.min(rawDelta, 0.1);
    const t = state.clock.elapsedTime;
    const motionScale = reducedMotion ? 0.22 : 1;
    const targetNight = isNight ? 1 : 0;

    nightFactorRef.current = THREE.MathUtils.lerp(
      nightFactorRef.current,
      targetNight,
      1 - Math.exp(-delta * 2.2)
    );
    const nf = nightFactorRef.current;

    // Base day/night targets
    targetBgRef.current.lerpColors(DAY_BG_COLOR, NIGHT_BG_COLOR, nf);
    targetFogRef.current.lerpColors(DAY_FOG_COLOR, NIGHT_FOG_COLOR, nf);
    targetDirRef.current.lerpColors(DAY_DIR_COLOR, NIGHT_DIR_COLOR, nf);
    targetFireRef.current.copy(DEFAULT_FIRE_COLOR);

    let targetFogDensity = THREE.MathUtils.lerp(0.013, 0.028, nf);
    let dirIntensityTarget = THREE.MathUtils.lerp(1.35, 0.65, nf);
    let fireBoost = 1;
    let moonTargetColor = DEFAULT_MOON_COLOR;
    let moonTargetEmissive = DEFAULT_MOON_EMISSIVE;
    let moonTargetHalo = DEFAULT_HALO_COLOR;
    let moonHaloMultiplier = 0.16;
    let moonEmissiveBoost = 1;

    // Dynamic Event Atmosphere overrides
    if (activeEventTheme === 'BLOOD_MOON') {
      targetBgRef.current.lerp(BLOOD_BG_COLOR, 0.85);
      targetFogRef.current.lerp(BLOOD_FOG_COLOR, 0.82);
      targetDirRef.current.lerp(BLOOD_DIR_COLOR, 0.78);
      targetFogDensity = Math.max(targetFogDensity, 0.032);
      dirIntensityTarget *= 1.15;
      moonTargetColor = BLOOD_MOON_COLOR;
      moonTargetEmissive = BLOOD_MOON_EMISSIVE;
      moonTargetHalo = BLOOD_HALO_COLOR;
      moonHaloMultiplier = 0.34;
      moonEmissiveBoost = 1.45;
    } else if (activeEventTheme === 'FOG') {
      targetBgRef.current.lerp(isNight ? FOG_BG_NIGHT : FOG_DAY_COLOR, 0.7);
      targetFogRef.current.lerp(isNight ? FOG_NIGHT_COLOR : FOG_DAY_COLOR, 0.85);
      targetFogDensity = isNight ? 0.068 : 0.042;
      moonHaloMultiplier = 0.08;
    } else if (activeEventTheme === 'FULL_MOON') {
      targetBgRef.current.lerp(FULL_MOON_BG, 0.72);
      targetFogRef.current.lerp(FULL_MOON_FOG, 0.7);
      targetDirRef.current.lerp(FULL_MOON_DIR, 0.8);
      dirIntensityTarget = THREE.MathUtils.lerp(1.35, 0.96, nf);
      moonTargetColor = FULL_MOON_COLOR;
      moonTargetEmissive = FULL_MOON_EMISSIVE;
      moonTargetHalo = FULL_MOON_HALO;
      moonHaloMultiplier = 0.32;
      moonEmissiveBoost = 1.4;
    } else if (activeEventTheme === 'BLESSING') {
      targetFireRef.current.copy(BLESSING_FIRE_COLOR);
      fireBoost = 1.38;
      targetFogDensity *= 0.82;
    } else if (activeEventTheme === 'SILENCE') {
      targetBgRef.current.lerp(SILENCE_BG_COLOR, 0.8);
      targetFogDensity = Math.max(targetFogDensity, 0.034);
    } else if (activeEventTheme === 'GHOST') {
      targetFogRef.current.lerp(GHOST_FOG_COLOR, 0.65);
      targetFogDensity = Math.max(targetFogDensity, 0.036);
    } else if (activeEventTheme === 'DAWN') {
      targetFogRef.current.lerp(DAWN_FOG_COLOR, 0.55);
    } else if (activeEventTheme === 'PEACE') {
      targetFogRef.current.lerp(PEACE_FOG_COLOR, 0.5);
    } else if (activeEventTheme === 'JUDGMENT') {
      targetFogRef.current.lerp(JUDGMENT_FOG_COLOR, 0.55);
    }

    const colorStep = 1 - Math.exp(-delta * 2.5);
    bgColorRef.current.lerp(targetBgRef.current, colorStep);
    fogRef.current.color.lerp(targetFogRef.current, colorStep);
    fogRef.current.density = THREE.MathUtils.lerp(
      fogRef.current.density,
      targetFogDensity,
      colorStep
    );

    if (dirLightRef.current) {
      dirLightRef.current.color.lerp(targetDirRef.current, colorStep);
      dirLightRef.current.intensity = THREE.MathUtils.lerp(
        dirLightRef.current.intensity,
        dirIntensityTarget,
        colorStep
      );
      dirLightRef.current.position.lerpVectors(DAY_DIR_POS, NIGHT_DIR_POS, nf);
    }

    if (hemiLightRef.current) {
      hemiLightRef.current.color.lerpColors(DAY_HEMI_SKY, NIGHT_HEMI_SKY, nf);
      hemiLightRef.current.groundColor.lerpColors(
        DAY_HEMI_GROUND,
        NIGHT_HEMI_GROUND,
        nf
      );
      hemiLightRef.current.intensity = THREE.MathUtils.lerp(0.7, 0.25, nf);
    }

    if (ambLightRef.current) {
      ambLightRef.current.color.lerpColors(DAY_AMB_COLOR, NIGHT_AMB_COLOR, nf);
      ambLightRef.current.intensity = THREE.MathUtils.lerp(0.28, 0.22, nf);
    }

    const flickerA =
      (Math.sin(t * 11.3) * 0.5 + Math.sin(t * 17.9 + 1.1) * 0.5) * motionScale;
    const flickerB =
      (Math.cos(t * 8.7 + 0.6) * 0.5 + Math.sin(t * 23.1) * 0.5) * motionScale;

    if (fireLightRef.current) {
      fireLightRef.current.color.lerp(targetFireRef.current, colorStep);
      const baseIntensity =
        THREE.MathUtils.lerp(1.4, 3.8, nf) * fireActivity * fireBoost;
      const flickerAmp = THREE.MathUtils.lerp(0.22, 0.55, nf) * fireBoost;
      fireLightRef.current.intensity = Math.max(
        0.5,
        baseIntensity + flickerA * flickerAmp + flickerB * (flickerAmp * 0.45)
      );
      fireLightRef.current.position.x = flickerB * 0.06;
      fireLightRef.current.position.z = flickerA * 0.06;
    }

    const flameScaleBoost = fireBoost > 1 ? 1.18 : 1;

    if (outerFlameRef.current) {
      const sy = (0.94 + flickerA * 0.16) * fireActivity * flameScaleBoost;
      const sxz = (0.96 - flickerA * 0.08) * flameScaleBoost;
      outerFlameRef.current.scale.set(sxz, sy, sxz);
      outerFlameRef.current.rotation.y = t * 0.9 * motionScale;
      outerFlameRef.current.position.x = flickerB * 0.03;
      outerFlameRef.current.position.z = flickerA * 0.025;
    }

    if (midFlameRef.current) {
      const sy = (0.96 + flickerB * 0.2) * fireActivity * flameScaleBoost;
      const sxz = (0.95 + flickerA * 0.08) * flameScaleBoost;
      midFlameRef.current.scale.set(sxz, sy, sxz);
      midFlameRef.current.rotation.y = -t * 1.35 * motionScale;
      midFlameRef.current.position.x = -flickerA * 0.025;
    }

    if (innerFlameRef.current) {
      const sy =
        (0.95 + Math.sin(t * 15.2) * 0.18 * motionScale) *
        fireActivity *
        flameScaleBoost;
      const sxz =
        (0.95 + Math.cos(t * 13.7) * 0.09 * motionScale) * flameScaleBoost;
      innerFlameRef.current.scale.set(sxz, sy, sxz);
      innerFlameRef.current.rotation.y = t * 1.9 * motionScale;
    }

    if (emberMeshRef.current) {
      const emberSpeedMult = reducedMotion ? 0.25 : 1;
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        const progress =
          (t * e.speed * fireActivity * emberSpeedMult + e.phase) % 1;
        const height = 0.28 + progress * e.maxHeight * (fireBoost > 1 ? 1.25 : 1);
        const angle = e.angleOffset + t * e.driftSpeed * motionScale;
        const spread = e.driftRadius * (0.25 + progress * 0.95);
        const envelope = Math.sin(progress * Math.PI);
        const s =
          e.baseScale * envelope * (0.8 + nf * 0.3) * (fireBoost > 1 ? 1.2 : 1);

        emberDummy.position.set(
          Math.cos(angle) * spread,
          height,
          Math.sin(angle) * spread
        );
        emberDummy.rotation.set(
          t * 2.1 * motionScale + i,
          t * 1.7 * motionScale + i,
          0
        );
        emberDummy.scale.setScalar(Math.max(0.001, s));
        emberDummy.updateMatrix();
        emberMeshRef.current.setMatrixAt(i, emberDummy.matrix);
      }
      emberMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    const hearthPulse =
      (Math.sin(t * 3.1) * 0.08 + Math.sin(t * 5.7) * 0.04) * motionScale;
    windowMaterial.emissiveIntensity =
      THREE.MathUtils.lerp(0.32, 2.25, nf) + hearthPulse * nf;

    const cauldronPulse =
      (Math.sin(t * 4.4 + 0.9) * 0.16 + Math.cos(t * 7.1) * 0.08) * motionScale;
    cauldronBrewMaterial.emissiveIntensity =
      THREE.MathUtils.lerp(0.35, 1.65, nf) + cauldronPulse * nf;
    cauldronEmberMaterial.emissiveIntensity =
      THREE.MathUtils.lerp(0.45, 1.9, nf) + cauldronPulse * 0.8 * nf;

    if (cauldronLightRef.current) {
      const baseCauldron = THREE.MathUtils.lerp(0.25, 1.55, nf);
      cauldronLightRef.current.intensity = Math.max(
        0.1,
        baseCauldron + cauldronPulse * 0.45 * nf
      );
    }

    if (moonGroupRef.current && moonMatRef.current && moonHaloMatRef.current) {
      const moonAlpha = THREE.MathUtils.smoothstep(nf, 0.12, 0.95);
      moonGroupRef.current.visible = moonAlpha > 0.01;
      moonMatRef.current.color.lerp(moonTargetColor, colorStep);
      moonMatRef.current.emissive.lerp(moonTargetEmissive, colorStep);
      moonMatRef.current.opacity = moonAlpha;
      moonMatRef.current.emissiveIntensity =
        (0.5 + moonAlpha * 1.1) * moonEmissiveBoost;
      moonHaloMatRef.current.color.lerp(moonTargetHalo, colorStep);
      moonHaloMatRef.current.opacity = moonAlpha * moonHaloMultiplier;
    }

    if (starMatRef.current && starPointsRef.current) {
      const starAlpha = THREE.MathUtils.smoothstep(nf, 0.18, 0.98);
      starPointsRef.current.visible = starAlpha > 0.01;
      starMatRef.current.opacity =
        starAlpha * (activeEventTheme === 'FOG' ? 0.3 : 0.92);
      starPointsRef.current.rotation.y = t * 0.006 * motionScale;
    }
  });

  return (
    <group name="village-environment">
      {/* Atmospheric Lighting */}
      <directionalLight
        ref={dirLightRef}
        castShadow={!reducedMotion}
        position={[20, 18, 16]}
        intensity={1.35}
        color="#ffd6a5"
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-bias={-0.0005}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-camera-near={1}
        shadow-camera-far={72}
      />
      {/* Subtle cool rim light to separate dark hair/outfits around the campfire */}
      <directionalLight
        position={[-16, 14, -18]}
        intensity={0.42}
        color="#bae6fd"
      />
      <hemisphereLight
        ref={hemiLightRef}
        args={['#ffb997', '#3b2a22', 0.7]}
      />
      <ambientLight ref={ambLightRef} color="#6a4e77" intensity={0.28} />

      {/* Ground & Clearing */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[42, 48]} />
        <meshStandardMaterial
          color="#1b2d22"
          roughness={0.95}
          metalness={0.02}
          flatShading
        />
      </mesh>

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.01, 0]}
        receiveShadow
      >
        <circleGeometry args={[9.5, 36]} />
        <meshStandardMaterial
          color="#5c4033"
          roughness={0.96}
          metalness={0.02}
          flatShading
        />
      </mesh>

      {/* Instanced Grass Tufts (1 draw call) */}
      <instancedMesh
        ref={grassInstancedRef}
        args={[sharedGeometries.grassTuft, sharedMaterials.grass, grassTufts.length]}
        receiveShadow
        frustumCulled={false}
      />

      {/* Central Campfire (GLB Bonfire base with instant procedural fallback + animated flames & embers) */}
      <group position={[0, 0, 0]} name="central-campfire">
        <ModelErrorBoundary
          fallback={
            <group>
              {/* Ring of 10 low-poly stones */}
              {campfireStones.map((stone, idx) => (
                <mesh
                  key={`stone-${idx}`}
                  geometry={sharedGeometries.stone}
                  position={stone.position}
                  rotation={stone.rotation}
                  scale={stone.scale}
                  castShadow
                  receiveShadow
                >
                  <meshStandardMaterial
                    color={idx % 2 === 0 ? '#666b73' : '#52575e'}
                    roughness={0.92}
                    metalness={0.04}
                    flatShading
                  />
                </mesh>
              ))}

              {/* Ash bed */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
                <circleGeometry args={[0.92, 12]} />
                <meshStandardMaterial
                  color="#261f1e"
                  roughness={1}
                  flatShading
                />
              </mesh>

              {/* 4 Crossed charred wooden logs */}
              {[
                { rot: [0.24, 0.15, Math.PI / 2 - 0.22], pos: [0, 0.14, 0.08] },
                { rot: [-0.22, 1.72, Math.PI / 2 - 0.18], pos: [0.06, 0.16, -0.04] },
                { rot: [0.18, 0.92, Math.PI / 2 + 0.24], pos: [-0.07, 0.15, -0.05] },
                { rot: [-0.25, 2.52, Math.PI / 2 + 0.2], pos: [0.02, 0.18, 0.05] },
              ].map((log, idx) => (
                <mesh
                  key={`log-${idx}`}
                  geometry={sharedGeometries.log}
                  position={log.pos as [number, number, number]}
                  rotation={log.rot as [number, number, number]}
                  castShadow
                  receiveShadow
                >
                  <meshStandardMaterial
                    color={idx % 2 === 0 ? '#3a2419' : '#2d1c14'}
                    roughness={0.94}
                    flatShading
                  />
                </mesh>
              ))}
            </group>
          }
        >
          <React.Suspense
            fallback={
              <group>
                {campfireStones.map((stone, idx) => (
                  <mesh
                    key={`stone-fb-${idx}`}
                    geometry={sharedGeometries.stone}
                    position={stone.position}
                    rotation={stone.rotation}
                    scale={stone.scale}
                    castShadow
                    receiveShadow
                  >
                    <meshStandardMaterial
                      color={idx % 2 === 0 ? '#666b73' : '#52575e'}
                      roughness={0.92}
                      metalness={0.04}
                      flatShading
                    />
                  </mesh>
                ))}
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
                  <circleGeometry args={[0.92, 12]} />
                  <meshStandardMaterial color="#261f1e" roughness={1} flatShading />
                </mesh>
              </group>
            }
          >
            <GlbBonfireBase />
          </React.Suspense>
        </ModelErrorBoundary>

        {/* 3 Nested animated low-poly flame meshes */}
        <mesh ref={outerFlameRef} position={[0, 0.62, 0]}>
          <coneGeometry args={[0.48, 1.15, 6]} />
          <meshStandardMaterial
            color="#ff5a1f"
            emissive="#ff5a1f"
            emissiveIntensity={1.65}
            roughness={0.4}
            flatShading
            toneMapped={false}
          />
        </mesh>

        <mesh ref={midFlameRef} position={[0, 0.56, 0]}>
          <octahedronGeometry args={[0.34, 0]} />
          <meshStandardMaterial
            color="#ff9e2c"
            emissive="#ff9e2c"
            emissiveIntensity={2.1}
            roughness={0.35}
            flatShading
            toneMapped={false}
          />
        </mesh>

        <mesh ref={innerFlameRef} position={[0, 0.44, 0]}>
          <coneGeometry args={[0.2, 0.62, 5]} />
          <meshStandardMaterial
            color="#ffe066"
            emissive="#ffe066"
            emissiveIntensity={2.6}
            roughness={0.3}
            flatShading
            toneMapped={false}
          />
        </mesh>

        {/* Rising glowing ember particles (24 desktop / 12 mobile) */}
        <instancedMesh
          key={`embers-${emberCount}`}
          ref={emberMeshRef}
          args={[sharedGeometries.ember, undefined, emberCount]}
          frustumCulled={false}
        >
          <meshStandardMaterial
            color="#ffae42"
            emissive="#ff7a24"
            emissiveIntensity={2.4}
            roughness={0.2}
            flatShading
            toneMapped={false}
          />
        </instancedMesh>

        {/* Flickering warm campfire pointLight */}
        <pointLight
          ref={fireLightRef}
          position={[0, 1.35, 0]}
          color="#ff8c3a"
          intensity={1.4}
          distance={20}
          decay={1.25}
        />
      </group>

      {/* Instanced Pine Forest Ring (40 trees in 4 InstancedMesh draw calls) */}
      <group name="pine-forest-ring">
        <instancedMesh
          ref={trunkInstancedRef}
          args={[sharedGeometries.trunk, sharedMaterials.pineTrunk, pineTrees.length]}
          castShadow={!reducedMotion}
          receiveShadow
          frustumCulled={false}
        />
        <instancedMesh
          ref={coneBottomInstancedRef}
          args={[sharedGeometries.coneBottom, sharedMaterials.pineFoliage, pineTrees.length]}
          receiveShadow
          frustumCulled={false}
        />
        <instancedMesh
          ref={coneMidInstancedRef}
          args={[sharedGeometries.coneMid, sharedMaterials.pineFoliage, pineTrees.length]}
          receiveShadow
          frustumCulled={false}
        />
        <instancedMesh
          ref={coneTopInstancedRef}
          args={[sharedGeometries.coneTop, sharedMaterials.pineFoliage, pineTrees.length]}
          receiveShadow
          frustumCulled={false}
        />
      </group>

      {/* 4 Village Houses (GLB house_1/house_2 with glowing windows + procedural cabin fallback) */}
      <group name="village-cabins">
        {cabins.map((cabin, idx) => {
          const houseUrl = idx % 2 === 0 ? MODEL_PATHS.house_1 : MODEL_PATHS.house_2;
          const proceduralCabin = (
            <group>
              {/* Cabin walls */}
              <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
                <boxGeometry args={[3.1, 2.3, 2.7]} />
                <meshStandardMaterial
                  color={cabin.wallColor}
                  roughness={0.92}
                  flatShading
                />
              </mesh>

              {/* Foundation plinth */}
              <mesh position={[0, 0.14, 0]} receiveShadow>
                <boxGeometry args={[3.3, 0.28, 2.9]} />
                <meshStandardMaterial
                  color="#474b52"
                  roughness={0.95}
                  flatShading
                />
              </mesh>

              {/* Pitched low-poly roof */}
              <mesh
                position={[0, 3.05, 0]}
                rotation={[0, Math.PI / 4, 0]}
                castShadow
                receiveShadow
              >
                <coneGeometry args={[2.65, 1.8, 4]} />
                <meshStandardMaterial
                  color={cabin.roofColor}
                  roughness={0.88}
                  flatShading
                />
              </mesh>

              {/* Small stone chimney */}
              <mesh position={[0.92, 3.25, -0.52]} castShadow>
                <boxGeometry args={[0.48, 1.25, 0.48]} />
                <meshStandardMaterial
                  color="#57534e"
                  roughness={0.94}
                  flatShading
                />
              </mesh>

              {/* Front wooden door */}
              <mesh position={[0, 0.85, 1.37]}>
                <boxGeometry args={[0.72, 1.4, 0.08]} />
                <meshStandardMaterial
                  color="#382216"
                  roughness={0.9}
                  flatShading
                />
              </mesh>

              {/* Front left emissive window */}
              <mesh position={[-0.92, 1.28, 1.36]}>
                <boxGeometry args={[0.56, 0.56, 0.08]} />
                <meshStandardMaterial
                  color="#2c1b12"
                  roughness={0.9}
                  flatShading
                />
              </mesh>
              <mesh position={[-0.92, 1.28, 1.39]} material={windowMaterial}>
                <planeGeometry args={[0.44, 0.44]} />
              </mesh>

              {/* Front right emissive window */}
              <mesh position={[0.92, 1.28, 1.36]}>
                <boxGeometry args={[0.56, 0.56, 0.08]} />
                <meshStandardMaterial
                  color="#2c1b12"
                  roughness={0.9}
                  flatShading
                />
              </mesh>
              <mesh position={[0.92, 1.28, 1.39]} material={windowMaterial}>
                <planeGeometry args={[0.44, 0.44]} />
              </mesh>

              {/* Side emissive windows */}
              <mesh position={[1.56, 1.28, 0]} rotation={[0, Math.PI / 2, 0]}>
                <boxGeometry args={[0.62, 0.56, 0.08]} />
                <meshStandardMaterial
                  color="#2c1b12"
                  roughness={0.9}
                  flatShading
                />
              </mesh>
              <mesh
                position={[1.59, 1.28, 0]}
                rotation={[0, Math.PI / 2, 0]}
                material={windowMaterial}
              >
                <planeGeometry args={[0.5, 0.44]} />
              </mesh>

              <mesh position={[-1.56, 1.28, 0]} rotation={[0, -Math.PI / 2, 0]}>
                <boxGeometry args={[0.62, 0.56, 0.08]} />
                <meshStandardMaterial
                  color="#2c1b12"
                  roughness={0.9}
                  flatShading
                />
              </mesh>
              <mesh
                position={[-1.59, 1.28, 0]}
                rotation={[0, -Math.PI / 2, 0]}
                material={windowMaterial}
              >
                <planeGeometry args={[0.5, 0.44]} />
              </mesh>
            </group>
          );

          return (
            <group
              key={`cabin-${idx}`}
              position={cabin.position}
              rotation={[0, cabin.rotationY, 0]}
              scale={cabin.scale}
            >
              <ModelErrorBoundary fallback={proceduralCabin}>
                <React.Suspense fallback={proceduralCabin}>
                  <GlbVillageHouse
                    url={houseUrl}
                    windowMaterial={windowMaterial}
                  />
                </React.Suspense>
              </ModelErrorBoundary>

              {/* Porch Lantern beside front of house */}
              <group position={[1.45, 0.95, 2.52]}>
                <mesh
                  position={[0, -0.45, 0]}
                  geometry={sharedGeometries.lanternPost}
                  material={sharedMaterials.lanternIron}
                  castShadow
                />
                <mesh
                  position={[0, 0.02, -0.14]}
                  geometry={sharedGeometries.lanternArm}
                  material={sharedMaterials.lanternIron}
                />
                <mesh
                  position={[0, -0.02, 0.02]}
                  rotation={[0, Math.PI / 4, 0]}
                  geometry={sharedGeometries.lanternCap}
                  material={sharedMaterials.lanternIron}
                />
                <mesh
                  position={[0, -0.14, 0.02]}
                  geometry={sharedGeometries.lanternGlass}
                  material={windowMaterial}
                />
              </group>
            </group>
          );
        })}
      </group>

      {/* Village Landmarks: Stone Well & Witch's Bubbling Cauldron */}
      <group name="village-landmarks">
        <group position={WELL_POS} rotation={[0, 0.65, 0]}>
          <ModelErrorBoundary fallback={null}>
            <React.Suspense fallback={null}>
              <GlbVillageProp url={MODEL_PATHS.well} targetHeight={2.4} />
            </React.Suspense>
          </ModelErrorBoundary>
        </group>

        <group position={CAULDRON_POS} rotation={[0, -0.55, 0]}>
          <ModelErrorBoundary fallback={null}>
            <React.Suspense fallback={null}>
              <GlbVillageProp
                url={MODEL_PATHS.cauldron}
                targetHeight={1.15}
                soupMaterial={cauldronBrewMaterial}
                emberMaterial={cauldronEmberMaterial}
              />
            </React.Suspense>
          </ModelErrorBoundary>
          <pointLight
            ref={cauldronLightRef}
            position={[0, 1.35, 0]}
            color="#34d399"
            intensity={isNight ? 1.55 : 0.25}
            distance={6.8}
            decay={1.6}
          />
        </group>
      </group>

      {/* Atmospheric Prowling Silhouette Wolf on Rocky Knoll during Blood Moon / Full Moon */}
      {isNight &&
        (activeEventTheme === 'BLOOD_MOON' ||
          activeEventTheme === 'FULL_MOON') && (
          <group
            name="event-prowling-wolf"
            position={WOLF_KNOLL_POS}
            rotation={[0, WOLF_KNOLL_ROT_Y, 0]}
          >
            {/* Rocky knoll perch */}
            <mesh
              geometry={sharedGeometries.stone}
              position={[0, 0.22, 0]}
              scale={[1.45, 0.42, 1.35]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                color="#334155"
                roughness={0.94}
                flatShading
              />
            </mesh>
            <mesh
              geometry={sharedGeometries.stone}
              position={[-0.78, 0.14, 0.35]}
              rotation={[0.2, 0.7, 0.1]}
              scale={[0.72, 0.28, 0.65]}
              receiveShadow
            >
              <meshStandardMaterial
                color="#1e293b"
                roughness={0.96}
                flatShading
              />
            </mesh>
            <mesh
              geometry={sharedGeometries.stone}
              position={[0.72, 0.16, -0.32]}
              rotation={[0.1, 1.4, -0.15]}
              scale={[0.8, 0.3, 0.7]}
              receiveShadow
            >
              <meshStandardMaterial
                color="#3f4756"
                roughness={0.95}
                flatShading
              />
            </mesh>

            <ModelErrorBoundary fallback={null}>
              <React.Suspense fallback={null}>
                <WerewolfModel3D
                  roleOverride={
                    activeEventTheme === 'BLOOD_MOON'
                      ? 'ALPHA_WOLF'
                      : 'WHITE_WOLF'
                  }
                  isBloodMoon={activeEventTheme === 'BLOOD_MOON'}
                  reducedMotion={reducedMotion}
                  seatPhase={4.2}
                  scale={1.12}
                  position={[0, 0.5, 0]}
                />
              </React.Suspense>
            </ModelErrorBoundary>
          </group>
        )}

      {/* Low-Poly Moon */}
      <group ref={moonGroupRef} position={[-18, 22, -26]} visible={isNight}>
        <mesh>
          <icosahedronGeometry args={[2.35, 1]} />
          <meshStandardMaterial
            ref={moonMatRef}
            color="#e2ecff"
            emissive="#b9d2ff"
            emissiveIntensity={1.6}
            roughness={0.6}
            flatShading
            transparent
            opacity={isNight ? 1 : 0}
            fog={false}
            toneMapped={false}
          />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[3.4, 1]} />
          <meshBasicMaterial
            ref={moonHaloMatRef}
            color="#8bb4ff"
            transparent
            opacity={isNight ? 0.16 : 0}
            depthWrite={false}
            fog={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Starfield Dome (180 desktop / 90 mobile) */}
      <points
        ref={starPointsRef}
        geometry={starGeometry}
        visible={isNight}
        frustumCulled={false}
      >
        <pointsMaterial
          ref={starMatRef}
          size={0.42}
          sizeAttenuation
          vertexColors
          transparent
          opacity={isNight ? 0.92 : 0}
          depthWrite={false}
          fog={false}
          toneMapped={false}
        />
      </points>
    </group>
  );
};

export const VillageEnvironment = React.memo(VillageEnvironmentInner);
