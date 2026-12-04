import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  AuraEmoteId,
  AuraPoseId,
  CharacterSkinId,
} from '../../types/game';
import { useSceneAssets } from './sceneAssets';

export interface AuraEffects3DProps {
  characterSkin?: CharacterSkinId;
  auraPose?: AuraPoseId;
  auraEmote?: AuraEmoteId;
  isGhost?: boolean;
  reducedMotion?: boolean;
  seatPhase?: number;
  mode?: 'classic' | 'standing_glb' | 'seated_glb' | 'wolf_pulse_only';
  showSkinCape?: boolean;
  centerZ?: number;
  bodyOffsetY?: number;
}

const SKIN_CAPE_CONFIG: Partial<
  Record<
    CharacterSkinId,
    {
      useBatCape?: boolean;
      scaleY?: number;
      scaleX?: number;
      clasp?: boolean;
    }
  >
> = {
  piccolo: { scaleY: 1.04, scaleX: 1.06, clasp: true },
  uchiha: { scaleY: 0.96, scaleX: 1.0, clasp: false },
  sung_jin_woo: { scaleY: 0.98, scaleX: 0.96, clasp: false },
  gohan: { scaleY: 0.62, scaleX: 0.88, clasp: true },
  batman: { useBatCape: true, scaleY: 1.06, scaleX: 1.12, clasp: true },
  aizen: { scaleY: 0.96, scaleX: 1.02, clasp: false },
};

const EMOTE_SHOCKWAVE_COLORS: Record<Exclude<AuraEmoteId, 'none'>, string> = {
  swag_walk: '#f59e0b',
  piccolo_flex: '#4ade80',
  heartburn_float: '#a855f7',
  monarch_domain: '#e11d48',
};

const AuraEffects3DInner: React.FC<AuraEffects3DProps> = ({
  characterSkin = 'none',
  auraPose = 'none',
  auraEmote = 'none',
  isGhost = false,
  reducedMotion = false,
  seatPhase = 0,
  mode = 'classic',
  showSkinCape = false,
  centerZ = 0,
  bodyOffsetY = 0,
}) => {
  const assets = useSceneAssets();

  const skinOuterRingRef = useRef<THREE.Mesh>(null);
  const skinInnerRingRef = useRef<THREE.Mesh>(null);
  const orbitGroupRef = useRef<THREE.Group>(null);
  const orbRedRef = useRef<THREE.Mesh>(null);
  const orbBlueRef = useRef<THREE.Mesh>(null);
  const pillarGroupRef = useRef<THREE.Group>(null);
  const capePivotRef = useRef<THREE.Group>(null);

  const shockwaveRef = useRef<THREE.Mesh>(null);
  const shockwaveSecondaryRef = useRef<THREE.Mesh>(null);
  const emoteOrbitRef = useRef<THREE.Group>(null);
  const domainPillarRef = useRef<THREE.Group>(null);

  const shockwaveColor =
    auraEmote !== 'none' ? EMOTE_SHOCKWAVE_COLORS[auraEmote] : '#f59e0b';

  const shockwaveMat = useMemo(() => {
    if (auraEmote === 'none' || isGhost) return null;
    return new THREE.MeshBasicMaterial({
      color: shockwaveColor,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
  }, [auraEmote, shockwaveColor, isGhost]);

  const shockwaveSecondaryMat = useMemo(() => {
    if (auraEmote !== 'piccolo_flex' && auraEmote !== 'monarch_domain') {
      return null;
    }
    if (isGhost) return null;
    return new THREE.MeshBasicMaterial({
      color: auraEmote === 'piccolo_flex' ? '#facc15' : '#9333ea',
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
  }, [auraEmote, isGhost]);

  useEffect(() => {
    return () => {
      shockwaveMat?.dispose();
    };
  }, [shockwaveMat]);

  useEffect(() => {
    return () => {
      shockwaveSecondaryMat?.dispose();
    };
  }, [shockwaveSecondaryMat]);

  useFrame((state) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const t = state.clock.elapsedTime;
    const motion = reducedMotion ? 0.2 : 1;

    if (skinOuterRingRef.current) {
      skinOuterRingRef.current.rotation.z = t * 0.42 * motion + seatPhase;
      const pulse = 1 + Math.sin(t * 2.4 + seatPhase) * 0.045 * motion;
      skinOuterRingRef.current.scale.set(pulse, pulse, 1);
    }

    if (skinInnerRingRef.current) {
      skinInnerRingRef.current.rotation.z = -t * 0.68 * motion - seatPhase;
    }

    if (orbitGroupRef.current) {
      orbitGroupRef.current.rotation.y = t * 1.15 * motion + seatPhase;
      orbitGroupRef.current.position.y =
        bodyOffsetY + 0.56 + Math.sin(t * 2.0 + seatPhase) * 0.08 * motion;
    }

    // Gojo Hollow Purple red/blue convergence orbit
    if (characterSkin === 'gojo' && orbRedRef.current && orbBlueRef.current) {
      const angle = t * 1.85 * motion + seatPhase;
      const radius = 0.58 + Math.sin(t * 2.6 + seatPhase) * 0.1 * motion;
      orbRedRef.current.position.set(
        Math.cos(angle) * radius,
        0.22 + Math.sin(angle * 2) * 0.12 * motion,
        Math.sin(angle) * radius
      );
      orbBlueRef.current.position.set(
        Math.cos(angle + Math.PI) * radius,
        0.22 - Math.sin(angle * 2) * 0.12 * motion,
        Math.sin(angle + Math.PI) * radius
      );
    }

    // Rising energy pillars for Sung Jin-Woo & Aizen
    if (pillarGroupRef.current) {
      const children = pillarGroupRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        const phase = (t * 0.85 * motion + i * 0.27 + seatPhase * 0.1) % 1;
        child.position.y = 0.35 + phase * 0.65;
        const s = Math.sin(phase * Math.PI);
        child.scale.set(0.85, Math.max(0.2, s * 1.15), 0.85);
      }
    }

    // GLB overlay cape wind flutter
    if (capePivotRef.current) {
      const isWindPose =
        auraPose === 'piccolo_aura' ||
        auraPose === 'monarch_arise' ||
        auraPose === 'infinity_hover';
      const baseTilt = isWindPose ? 0.38 : 0.14;
      const speed = isWindPose || auraEmote === 'piccolo_flex' ? 4.4 : 1.9;
      const amp = isWindPose || auraEmote === 'piccolo_flex' ? 0.12 : 0.05;
      capePivotRef.current.rotation.x =
        baseTilt + Math.sin(t * speed + seatPhase) * amp * motion;
      capePivotRef.current.rotation.z =
        Math.cos(t * speed * 0.75 + seatPhase) * 0.05 * motion;
    }

    // Emote shockwave & stardust
    if (shockwaveRef.current && auraEmote !== 'none') {
      const bpm =
        auraEmote === 'swag_walk' || auraEmote === 'piccolo_flex' ? 128 : 92;
      const cycle = ((t * (bpm / 60)) / 2 + seatPhase * 0.1) % 1;
      const s = 0.72 + cycle * (mode === 'wolf_pulse_only' ? 0.75 : 0.92) * motion;
      shockwaveRef.current.scale.set(s, s, 1);
      if (shockwaveMat) {
        shockwaveMat.opacity = (1 - cycle) * (mode === 'wolf_pulse_only' ? 0.45 : 0.72);
      }
    }

    if (shockwaveSecondaryRef.current && auraEmote !== 'none') {
      const bpm = auraEmote === 'piccolo_flex' ? 128 : 92;
      const cycle = (((t * (bpm / 60)) / 2 + 0.5 + seatPhase * 0.1) % 1);
      const s = 0.68 + cycle * 0.95 * motion;
      shockwaveSecondaryRef.current.scale.set(s, s, 1);
      if (shockwaveSecondaryMat) {
        shockwaveSecondaryMat.opacity = (1 - cycle) * 0.55;
      }
    }

    if (emoteOrbitRef.current && auraEmote === 'heartburn_float') {
      emoteOrbitRef.current.rotation.y = t * 0.75 * motion + seatPhase;
      emoteOrbitRef.current.position.y =
        bodyOffsetY + 0.72 + Math.sin(t * 1.4 + seatPhase) * 0.1 * motion;
    }

    if (domainPillarRef.current && auraEmote === 'monarch_domain') {
      const children = domainPillarRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        const phase = (t * 0.55 * motion + i * 0.22 + seatPhase * 0.1) % 1;
        child.position.y = 0.3 + phase * 0.75;
        const s = Math.sin(phase * Math.PI);
        child.scale.set(0.9, Math.max(0.2, s * 1.25), 0.9);
      }
    }
  });

  if (!assets) return null;
  const { geometries: g, materials: m } = assets;
  const castShadow = !isGhost;

  // Wolf-only mode: subtle ground emote pulse only, never humanoid skin/cape/pillars
  if (mode === 'wolf_pulse_only') {
    if (auraEmote === 'none') return null;
    return (
      <group position={[0, 0.044, centerZ]}>
        <mesh
          ref={shockwaveRef}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={g.auraShockwaveRing}
          material={isGhost ? m.ghost : shockwaveMat ?? m.auraEmberRing}
        />
      </group>
    );
  }

  const hasSkin = characterSkin !== 'none';
  const hasEmote = auraEmote !== 'none';
  const capeCfg = SKIN_CAPE_CONFIG[characterSkin];

  if (!hasSkin && !hasEmote) {
    return null;
  }

  // Skin ring & shard material selection (strictly ghost material when isGhost)
  let ringMat: THREE.Material = m.ghost;
  let shardMat: THREE.Material = m.ghost;
  let pillarMat: THREE.Material = m.ghost;

  if (!isGhost) {
    switch (characterSkin) {
      case 'piccolo':
        ringMat = m.auraEmeraldRing;
        shardMat = m.auraEmeraldShard;
        break;
      case 'uchiha':
        ringMat = m.auraCrimsonRing;
        shardMat = m.auraCrimsonShard;
        break;
      case 'sung_jin_woo':
        ringMat = m.auraShadowRing;
        pillarMat = m.auraShadowPillar;
        shardMat = m.auraMoonOrb;
        break;
      case 'gohan':
        ringMat = m.auraBeastRing;
        shardMat = m.auraBeastShard;
        break;
      case 'batman':
        ringMat = m.auraBatRing;
        shardMat = m.auraBatWisp;
        break;
      case 'gojo':
        ringMat = m.auraInfinityRing;
        break;
      case 'jotaro':
        ringMat = m.auraJotaroRing;
        shardMat = m.auraJotaroShard;
        break;
      case 'aizen':
        ringMat = m.auraReiatsuRing;
        pillarMat = m.auraReiatsuPillar;
        shardMat = m.auraEmberOrb;
        break;
      default:
        break;
    }
  }

  const capeClothMat = isGhost
    ? m.ghost
    : characterSkin === 'piccolo' ||
        characterSkin === 'gohan' ||
        characterSkin === 'aizen'
      ? m.whiteCloth
      : characterSkin === 'batman' || characterSkin === 'uchiha'
        ? m.obsidianCloth
        : m.charcoalArmor;

  const capeClaspMat = isGhost ? m.ghost : m.goldMetal;
  const capeBaseY =
    (mode === 'seated_glb' ? 1.24 : 1.38) + (isGhost ? 0 : bodyOffsetY);
  const capeBaseZ = mode === 'seated_glb' ? -0.18 : -0.16;

  return (
    <group>
      {/* Signature Back Cape Overlay (for GLB ModelAvatar3D when skin has a cape) */}
      {showSkinCape && capeCfg && (
        <group position={[0, capeBaseY, centerZ + capeBaseZ]}>
          {capeCfg.clasp && (
            <mesh
              position={[0, 0.02, 0.02]}
              geometry={g.capeClasp}
              material={capeClaspMat}
              castShadow={castShadow}
            />
          )}
          <group
            ref={capePivotRef}
            rotation={[0.16, 0, 0]}
            scale={[capeCfg.scaleX ?? 1, capeCfg.scaleY ?? 1, 1]}
          >
            <mesh
              geometry={capeCfg.useBatCape ? g.batCapeBody : g.skinCapeBody}
              material={capeClothMat}
              castShadow={castShadow}
              receiveShadow={!isGhost}
            />
          </group>
        </group>
      )}

      {/* Ground Aura Rings & Floating Shards/Orbs for Stylized Skins */}
      {hasSkin && (
        <group position={[0, 0, centerZ]}>
          <mesh
            ref={skinOuterRingRef}
            position={[0, 0.044, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={g.accessoryAuraOuter}
            material={ringMat}
          />
          <mesh
            ref={skinInnerRingRef}
            position={[0, 0.048, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={
              characterSkin === 'batman' || characterSkin === 'sung_jin_woo'
                ? g.auraSigilHex
                : g.accessoryAuraInner
            }
            material={ringMat}
          />

          {/* Gojo Limitless: Crimson & Blue Hollow Purple Convergence Orbs */}
          {characterSkin === 'gojo' && (
            <group ref={orbitGroupRef} position={[0, bodyOffsetY + 0.56, 0]}>
              <mesh
                ref={orbRedRef}
                position={[0.58, 0.22, 0]}
                geometry={g.auraOrb}
                material={isGhost ? m.ghost : m.auraRedOrb}
              />
              <mesh
                ref={orbBlueRef}
                position={[-0.58, 0.22, 0]}
                geometry={g.auraOrb}
                material={isGhost ? m.ghost : m.auraBlueOrb}
              />
            </group>
          )}

          {/* Orbiting Shards / Wisps for Piccolo, Uchiha, Gohan, Batman, Jotaro */}
          {(characterSkin === 'piccolo' ||
            characterSkin === 'uchiha' ||
            characterSkin === 'gohan' ||
            characterSkin === 'batman' ||
            characterSkin === 'jotaro') && (
            <group ref={orbitGroupRef} position={[0, bodyOffsetY + 0.56, 0]}>
              <mesh
                position={[0.64, 0.08, 0]}
                rotation={[0.2, 0, -0.25]}
                geometry={characterSkin === 'batman' ? g.spiritWisp : g.auraShard}
                material={shardMat}
              />
              <mesh
                position={[-0.34, 0.34, 0.56]}
                rotation={[-0.25, 0.5, 0.2]}
                geometry={characterSkin === 'batman' ? g.spiritWisp : g.auraShard}
                material={shardMat}
              />
              <mesh
                position={[-0.34, -0.04, -0.56]}
                rotation={[0.22, -0.4, 0.3]}
                geometry={characterSkin === 'batman' ? g.spiritWisp : g.auraShard}
                material={shardMat}
              />
              <mesh
                position={[0.28, 0.44, -0.5]}
                rotation={[-0.18, 0.2, -0.22]}
                geometry={characterSkin === 'batman' ? g.spiritWisp : g.auraShard}
                material={shardMat}
              />
            </group>
          )}

          {/* Ascending Shadow / Reiatsu Pillars (suppressed when isGhost) */}
          {!isGhost &&
            (characterSkin === 'sung_jin_woo' || characterSkin === 'aizen') && (
              <group ref={pillarGroupRef}>
                <mesh
                  position={[0.58, 0.48, 0.24]}
                  geometry={g.auraPillar}
                  material={pillarMat}
                />
                <mesh
                  position={[-0.58, 0.48, 0.24]}
                  geometry={g.auraPillar}
                  material={pillarMat}
                />
                <mesh
                  position={[0.42, 0.48, -0.48]}
                  geometry={g.auraPillar}
                  material={pillarMat}
                />
                <mesh
                  position={[-0.42, 0.48, -0.48]}
                  geometry={g.auraPillar}
                  material={pillarMat}
                />
              </group>
            )}
        </group>
      )}

      {/* Emote Shockwaves, Stardust Wisps & Domain Pillars */}
      {hasEmote && (
        <group position={[0, 0, centerZ]}>
          <mesh
            ref={shockwaveRef}
            position={[0, 0.052, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={g.auraShockwaveRing}
            material={isGhost ? m.ghost : shockwaveMat ?? ringMat}
          />

          {(auraEmote === 'piccolo_flex' || auraEmote === 'monarch_domain') && (
            <mesh
              ref={shockwaveSecondaryRef}
              position={[0, 0.056, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={g.auraSigilHex}
              material={isGhost ? m.ghost : shockwaveSecondaryMat ?? ringMat}
            />
          )}

          {auraEmote === 'heartburn_float' && (
            <group ref={emoteOrbitRef} position={[0, bodyOffsetY + 0.72, 0]}>
              <mesh
                position={[0.56, 0.14, 0.22]}
                geometry={g.spiritWisp}
                material={isGhost ? m.ghost : m.auraMoonOrb}
              />
              <mesh
                position={[-0.54, 0.28, -0.18]}
                geometry={g.spiritWisp}
                material={isGhost ? m.ghost : m.auraJotaroShard}
              />
              <mesh
                position={[0.12, 0.42, -0.56]}
                geometry={g.spiritWisp}
                material={isGhost ? m.ghost : m.auraMoonOrb}
              />
              <mesh
                position={[-0.18, -0.02, 0.58]}
                geometry={g.spiritWisp}
                material={isGhost ? m.ghost : m.auraJotaroShard}
              />
            </group>
          )}

          {!isGhost && auraEmote === 'monarch_domain' && (
            <group ref={domainPillarRef}>
              <mesh
                position={[0.68, 0.45, 0]}
                geometry={g.auraPillar}
                material={m.auraShadowPillar}
              />
              <mesh
                position={[-0.68, 0.45, 0]}
                geometry={g.auraPillar}
                material={m.auraShadowPillar}
              />
              <mesh
                position={[0, 0.45, -0.68]}
                geometry={g.auraPillar}
                material={m.auraShadowPillar}
              />
            </group>
          )}
        </group>
      )}
    </group>
  );
};

export const AuraEffects3D = React.memo(AuraEffects3DInner);
