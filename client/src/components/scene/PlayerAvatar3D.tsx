import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  Award,
  Crown,
  Droplet,
  Flame,
  Ghost,
  Heart,
  Mic,
  Music,
  PawPrint,
  VolumeX,
} from 'lucide-react';
import * as THREE from 'three';
import { HatStyle, PublicPlayer } from '../../types/game';
import { ROLE_INFO } from '../../config/constants';
import {
  deriveScarfColor,
  SceneAssets,
  useSceneAssets,
  useSharedColorMaterial,
} from './sceneAssets';

export interface PlayerAvatar3DProps {
  player: PublicPlayer;
  position: [number, number, number];
  rotationY: number;
  isMe: boolean;
  isTargetable: boolean;
  isSelected: boolean;
  isWerewolfAlly: boolean;
  isBittenHint: boolean;
  isSilenced?: boolean;
  isLover?: boolean;
  isDousedByMe?: boolean;
  isCharmed?: boolean;
  isRevealedMayor?: boolean;
  isSpeaking?: boolean;
  reducedMotion?: boolean;
  voteCount: number;
  onSelect?: (playerId: string) => void;
}

interface HatMeshProps {
  hatStyle: HatStyle;
  assets: SceneAssets;
  hatMat: THREE.Material;
  isGhost: boolean;
}

const HatMesh: React.FC<HatMeshProps> = React.memo(
  ({ hatStyle, assets, hatMat, isGhost }) => {
    const { geometries: g, materials: m } = assets;
    const castShadow = !isGhost;

    switch (hatStyle) {
      case 'beanie':
        return (
          <group>
            <mesh
              position={[0, 0.17, 0]}
              geometry={g.beanieBrim}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.22, 0]}
              geometry={g.beanieDome}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.49, 0]}
              geometry={g.beaniePom}
              material={hatMat}
              castShadow={castShadow}
            />
          </group>
        );

      case 'witch':
        return (
          <group>
            <mesh
              position={[0, 0.21, 0]}
              geometry={g.witchBrim}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.255, 0]}
              geometry={g.witchBand}
              material={isGhost ? m.ghost : m.witchBand}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.54, -0.04]}
              rotation={[-0.14, 0, 0]}
              geometry={g.witchCone}
              material={hatMat}
              castShadow={castShadow}
            />
          </group>
        );

      case 'straw':
        return (
          <group>
            <mesh
              position={[0, 0.2, 0]}
              geometry={g.strawBrim}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.245, 0]}
              geometry={g.strawBand}
              material={isGhost ? m.ghost : m.strawBand}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.31, 0]}
              geometry={g.strawCrown}
              material={hatMat}
              castShadow={castShadow}
            />
          </group>
        );

      case 'crown':
        return (
          <group>
            <mesh
              position={[0, 0.24, 0]}
              geometry={g.crownBand}
              material={isGhost ? m.ghost : m.goldMetal}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.34, 0.21]}
              geometry={g.crownSpike}
              material={isGhost ? m.ghost : m.goldMetal}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.34, -0.21]}
              geometry={g.crownSpike}
              material={isGhost ? m.ghost : m.goldMetal}
              castShadow={castShadow}
            />
            <mesh
              position={[0.21, 0.34, 0]}
              geometry={g.crownSpike}
              material={isGhost ? m.ghost : m.goldMetal}
              castShadow={castShadow}
            />
            <mesh
              position={[-0.21, 0.34, 0]}
              geometry={g.crownSpike}
              material={isGhost ? m.ghost : m.goldMetal}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.24, 0.245]}
              geometry={g.crownGem}
              material={hatMat}
              castShadow={castShadow}
            />
          </group>
        );

      case 'bandana':
        return (
          <group>
            <mesh
              position={[0, 0.14, 0]}
              geometry={g.bandanaWrap}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.21, -0.01]}
              geometry={g.bandanaTop}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.14, -0.245]}
              geometry={g.bandanaKnot}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[-0.045, 0.05, -0.28]}
              rotation={[0.25, 0, -0.22]}
              geometry={g.bandanaTail}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0.045, 0.05, -0.28]}
              rotation={[0.25, 0, 0.22]}
              geometry={g.bandanaTail}
              material={hatMat}
              castShadow={castShadow}
            />
          </group>
        );

      case 'none':
      default:
        return (
          <group>
            <mesh
              position={[0, 0.21, -0.01]}
              geometry={g.hairTop}
              material={isGhost ? m.ghost : m.hair}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.04, -0.2]}
              geometry={g.hairBack}
              material={isGhost ? m.ghost : m.hair}
              castShadow={castShadow}
            />
            <mesh
              position={[0.08, 0.16, 0.2]}
              geometry={g.hairBangs}
              material={isGhost ? m.ghost : m.hair}
              castShadow={castShadow}
            />
          </group>
        );
    }
  }
);

const PlayerAvatar3DInner: React.FC<PlayerAvatar3DProps> = ({
  player,
  position,
  rotationY,
  isMe,
  isTargetable,
  isSelected,
  isWerewolfAlly,
  isBittenHint,
  isSilenced = false,
  isLover = false,
  isDousedByMe = false,
  isCharmed = false,
  isRevealedMayor = false,
  isSpeaking = false,
  reducedMotion = false,
  voteCount,
  onSelect,
}) => {
  const assets = useSceneAssets();
  const { shirtColor, hatStyle, hatColor } = player.appearance;
  const scarfColor = useMemo(() => deriveScarfColor(shirtColor), [shirtColor]);

  const shirtDynamicMat = useSharedColorMaterial(shirtColor, 0.82, 0.05);
  const hatDynamicMat = useSharedColorMaterial(hatColor, 0.85, 0.06);
  const scarfDynamicMat = useSharedColorMaterial(scarfColor, 0.88, 0.04);

  const bodyRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const speakingRingRef = useRef<THREE.Mesh>(null);
  const speakingRingMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const wispGroupRef = useRef<THREE.Group>(null);
  const dousedDropRef = useRef<THREE.Group>(null);

  const [hovered, setHovered] = useState(false);
  const hoveredRef = useRef(false);

  const isGhost = !player.isAlive;
  const castShadow = !isGhost;
  const revealedInfo = player.revealedRole ? ROLE_INFO[player.revealedRole] : null;

  useEffect(() => {
    hoveredRef.current = hovered;
    if (hovered && isTargetable) {
      document.body.style.cursor = 'pointer';
    } else if (!isTargetable && hovered) {
      document.body.style.cursor = 'auto';
    }
  }, [hovered, isTargetable]);

  useEffect(() => {
    return () => {
      if (hoveredRef.current) {
        document.body.style.cursor = 'auto';
      }
    };
  }, []);

  useFrame((state, delta) => {
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    const t = state.clock.elapsedTime;
    const phase = player.seatIndex * 1.37;
    const dt = Math.min(delta, 0.1);
    const motionScale = reducedMotion ? 0.2 : 1;

    if (bodyRef.current) {
      const targetY = isGhost
        ? 0.96 + Math.sin(t * 2.0 + player.seatIndex) * 0.13 * motionScale
        : 0;
      bodyRef.current.position.y = THREE.MathUtils.lerp(
        bodyRef.current.position.y,
        targetY,
        1 - Math.exp(-5 * dt)
      );
    }

    if (torsoRef.current) {
      if (!isGhost) {
        const breath = Math.sin(t * 2.1 + phase) * motionScale;
        torsoRef.current.scale.set(
          1 + breath * 0.018,
          1 + breath * 0.024,
          1 + breath * 0.018
        );
        torsoRef.current.position.y = 0.65 + breath * 0.008;
      } else {
        torsoRef.current.scale.set(1, 1, 1);
        torsoRef.current.position.y = 0.65;
      }
    }

    if (headRef.current) {
      if (!isGhost) {
        const speakBob =
          isSpeaking && !reducedMotion ? Math.abs(Math.sin(t * 14.5 + phase)) * 0.042 : 0;
        const speakNod =
          isSpeaking && !reducedMotion ? Math.sin(t * 11.2 + phase) * 0.08 : 0;

        headRef.current.position.y = 0.93 + speakBob;
        headRef.current.rotation.y =
          (Math.sin(t * 0.75 + phase) * 0.16 +
            Math.sin(t * 0.31 + phase * 1.7) * 0.08) *
          motionScale;
        headRef.current.rotation.z = Math.sin(t * 0.55 + phase) * 0.05 * motionScale;
        headRef.current.rotation.x =
          Math.sin(t * 1.05 + phase) * 0.04 * motionScale + speakNod;
      } else {
        headRef.current.position.y = 0.93;
        headRef.current.rotation.y = Math.sin(t * 0.85 + phase) * 0.1 * motionScale;
        headRef.current.rotation.z = Math.sin(t * 1.05 + phase) * 0.06 * motionScale;
        headRef.current.rotation.x = 0.08;
      }
    }

    if (ringRef.current && ringMatRef.current) {
      if (isSelected) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 6 * motionScale);
        const scale = 1 + pulse * 0.1 * motionScale;
        ringRef.current.scale.set(scale, scale, 1);
        ringMatRef.current.opacity = 0.68 + pulse * 0.3;
      } else if (hovered && isTargetable) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 4 * motionScale);
        const scale = 1 + pulse * 0.05 * motionScale;
        ringRef.current.scale.set(scale, scale, 1);
        ringMatRef.current.opacity = 0.48 + pulse * 0.25;
      } else if (isMe) {
        ringRef.current.scale.set(1, 1, 1);
        ringMatRef.current.opacity = 0.42;
      }
    }

    if (speakingRingRef.current && speakingRingMatRef.current && isSpeaking && !isGhost) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 8.5);
      const scale = reducedMotion ? 1.04 : 1 + pulse * 0.18;
      speakingRingRef.current.scale.set(scale, scale, 1);
      speakingRingMatRef.current.opacity = 0.45 + pulse * 0.45;
    }

    if (wispGroupRef.current && isGhost) {
      wispGroupRef.current.rotation.y = t * (reducedMotion ? 0.25 : 1.15) + phase;
      wispGroupRef.current.position.y =
        0.52 + Math.sin(t * 2.4 + phase) * 0.08 * motionScale;
    }

    if (dousedDropRef.current && isDousedByMe) {
      dousedDropRef.current.position.y =
        0.38 + Math.sin(t * 3.2 + phase) * 0.06 * motionScale;
      dousedDropRef.current.rotation.y = t * (reducedMotion ? 0.3 : 1.5);
    }
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    if (isTargetable) {
      document.body.style.cursor = 'pointer';
    }
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(false);
    if (document.body.style.cursor === 'pointer') {
      document.body.style.cursor = 'auto';
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!isTargetable) return;
    e.stopPropagation();
    onSelect?.(player.id);
  };

  if (!assets || !shirtDynamicMat || !hatDynamicMat || !scarfDynamicMat) {
    return null;
  }

  const { geometries: g, materials: m } = assets;

  const shirtMat = isGhost ? m.ghost : shirtDynamicMat;
  const hatMat = isGhost ? m.ghost : hatDynamicMat;
  const scarfMat = isGhost ? m.ghost : scarfDynamicMat;
  const skinMat = isGhost ? m.ghost : m.skin;
  const noseMat = isGhost ? m.ghost : m.nose;
  const pantsMat = isGhost ? m.ghost : m.pants;
  const pantsDarkMat = isGhost ? m.ghost : m.pantsDark;
  const bootMat = isGhost ? m.ghost : m.bootLeather;
  const bootCuffMat = isGhost ? m.ghost : m.bootCuff;
  const bootSoleMat = isGhost ? m.ghost : m.bootSole;
  const beltMat = isGhost ? m.ghost : m.belt;
  const buckleMat = isGhost ? m.ghost : m.beltBuckle;

  const showRing = isSelected || (hovered && isTargetable) || isMe;
  const ringColor = isSelected
    ? isBittenHint
      ? '#ef4444'
      : '#f59e0b'
    : hovered && isTargetable
      ? '#fbbf24'
      : '#38bdf8';

  const hasBadgeRow =
    isWerewolfAlly ||
    isBittenHint ||
    isGhost ||
    Boolean(revealedInfo) ||
    voteCount > 0 ||
    isSilenced ||
    isLover ||
    isDousedByMe ||
    isCharmed ||
    isRevealedMayor ||
    isSpeaking;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Ground Selection / Highlight Ring (kept mounted for zero alloc) */}
      <mesh
        ref={ringRef}
        visible={showRing}
        position={[0, 0.03, 0.12]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={g.groundRing}
      >
        <meshBasicMaterial
          ref={ringMatRef}
          color={ringColor}
          transparent
          opacity={isSelected ? 0.85 : hovered && isTargetable ? 0.55 : 0.4}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Audio-Reactive Speaking Pulse Ring */}
      <mesh
        ref={speakingRingRef}
        visible={isSpeaking && !isGhost}
        position={[0, 0.045, 0.12]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={g.speakingPulseRing}
      >
        <meshBasicMaterial
          ref={speakingRingMatRef}
          color="#34d399"
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Piper Charmed Violet Aura Ring */}
      <mesh
        visible={isCharmed && !isGhost}
        position={[0, 0.036, 0.12]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={g.auraRing}
        material={m.charmedAura}
      />

      {/* Arsonist Doused Amber Ring & Floating Oil-Drop Flame */}
      <group visible={isDousedByMe && !isGhost}>
        <mesh
          position={[0, 0.04, 0.12]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={g.auraRing}
          material={m.dousedAura}
        />
        <group ref={dousedDropRef} position={[0.62, 0.38, 0.25]}>
          <mesh geometry={g.dousedDropBase} material={m.dousedFlame} />
          <mesh
            position={[0, 0.09, 0]}
            geometry={g.dousedDrop}
            material={m.dousedFlame}
          />
        </group>
      </group>

      {/* Wooden Log Seat */}
      <group position={[0, 0.28, 0]}>
        <mesh
          rotation={[0, 0, Math.PI / 2]}
          geometry={g.seatLog}
          material={m.seatLog}
          castShadow
          receiveShadow
        />
        <mesh
          position={[-0.685, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          geometry={g.seatLogCap}
          material={m.seatLogCap}
          receiveShadow
        />
        <mesh
          position={[0.685, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          geometry={g.seatLogCap}
          material={m.seatLogCap}
          receiveShadow
        />
      </group>

      {/* Carved Stone Tombstone & Orbiting Spirit Wisps when Dead */}
      {isGhost && (
        <group
          position={[0, 0, 0.28]}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onClick={handleClick}
        >
          <mesh
            position={[0, 0.07, 0]}
            geometry={g.tombstoneBase}
            material={m.tombstoneDark}
            castShadow
            receiveShadow
          />
          <mesh
            position={[0, 0.45, 0]}
            geometry={g.tombstoneSlab}
            material={m.tombstoneStone}
            castShadow
            receiveShadow
          />
          <mesh
            position={[0, 0.76, 0]}
            rotation={[Math.PI / 2, 0, Math.PI / 2]}
            geometry={g.tombstoneCap}
            material={m.tombstoneStone}
            castShadow
          />
          <mesh
            position={[0, 0.52, 0.095]}
            geometry={g.tombstoneCrossV}
            material={m.tombstoneEngrave}
          />
          <mesh
            position={[0, 0.58, 0.095]}
            geometry={g.tombstoneCrossH}
            material={m.tombstoneEngrave}
          />

          {/* Orbiting Spirit Wisps */}
          <group ref={wispGroupRef} position={[0, 0.52, -0.15]}>
            <mesh
              position={[0.58, 0.1, 0]}
              geometry={g.spiritWisp}
              material={m.spiritWisp}
            />
            <mesh
              position={[-0.4, 0.25, 0.42]}
              geometry={g.spiritWisp}
              material={m.spiritWisp}
            />
            <mesh
              position={[-0.22, -0.05, -0.52]}
              geometry={g.spiritWisp}
              material={m.spiritWisp}
            />
          </group>
        </group>
      )}

      {/* Seated / Spectral Low-Poly Player Character */}
      <group
        ref={bodyRef}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        {/* Hips & Seated Legs */}
        <mesh
          position={[0, 0.57, 0.02]}
          geometry={g.hips}
          material={pantsMat}
          castShadow={castShadow}
          receiveShadow={!isGhost}
        />

        {/* Left Leg + Cuffed Boot */}
        <mesh
          position={[-0.15, 0.53, 0.26]}
          geometry={g.thigh}
          material={pantsMat}
          castShadow={castShadow}
        />
        <mesh
          position={[-0.15, 0.32, 0.43]}
          geometry={g.shin}
          material={pantsDarkMat}
          castShadow={castShadow}
        />
        <mesh
          position={[-0.15, 0.185, 0.435]}
          geometry={g.bootCuff}
          material={bootCuffMat}
          castShadow={castShadow}
        />
        <mesh
          position={[-0.15, 0.095, 0.49]}
          geometry={g.bootFoot}
          material={bootMat}
          castShadow={castShadow}
        />
        <mesh
          position={[-0.15, 0.02, 0.49]}
          geometry={g.bootSole}
          material={bootSoleMat}
        />

        {/* Right Leg + Cuffed Boot */}
        <mesh
          position={[0.15, 0.53, 0.26]}
          geometry={g.thigh}
          material={pantsMat}
          castShadow={castShadow}
        />
        <mesh
          position={[0.15, 0.32, 0.43]}
          geometry={g.shin}
          material={pantsDarkMat}
          castShadow={castShadow}
        />
        <mesh
          position={[0.15, 0.185, 0.435]}
          geometry={g.bootCuff}
          material={bootCuffMat}
          castShadow={castShadow}
        />
        <mesh
          position={[0.15, 0.095, 0.49]}
          geometry={g.bootFoot}
          material={bootMat}
          castShadow={castShadow}
        />
        <mesh
          position={[0.15, 0.02, 0.49]}
          geometry={g.bootSole}
          material={bootSoleMat}
        />

        {/* Torso, Arms & Head */}
        <group ref={torsoRef} position={[0, 0.65, 0]}>
          {/* Tunic */}
          <mesh
            position={[0, 0.33, 0]}
            geometry={g.torso}
            material={shirtMat}
            castShadow={castShadow}
          />

          {/* Waist Belt & Metallic Buckle */}
          <mesh
            position={[0, 0.07, 0]}
            geometry={g.belt}
            material={beltMat}
            castShadow={castShadow}
          />
          <mesh
            position={[0, 0.075, 0.295]}
            geometry={g.beltBuckle}
            material={buckleMat}
            castShadow={castShadow}
          />

          {/* Scarf Collar & Tail */}
          <mesh
            position={[0, 0.64, 0.01]}
            rotation={[Math.PI / 2, 0, 0]}
            geometry={g.scarfCollar}
            material={scarfMat}
            castShadow={castShadow}
          />
          <mesh
            position={[0.11, 0.5, 0.22]}
            rotation={[0.25, 0, -0.14]}
            geometry={g.scarfTail}
            material={scarfMat}
            castShadow={castShadow}
          />

          {/* Mayor Golden Sash & Chest Badge */}
          {isRevealedMayor && !isGhost && (
            <group>
              <mesh
                position={[0, 0.34, 0.02]}
                rotation={[0, 0, -0.62]}
                geometry={g.mayorSash}
                material={m.mayorSash}
                castShadow
              />
              <mesh
                position={[0.12, 0.44, 0.26]}
                geometry={g.mayorBadge}
                material={m.mayorBadge}
              />
            </group>
          )}

          {/* Neck */}
          <mesh
            position={[0, 0.69, 0]}
            geometry={g.neck}
            material={skinMat}
            castShadow={castShadow}
          />

          {/* Left Arm resting on knee */}
          <mesh
            position={[-0.305, 0.405, 0.07]}
            rotation={[-0.32, 0, -0.08]}
            geometry={g.upperArm}
            material={shirtMat}
            castShadow={castShadow}
          />
          <mesh
            position={[-0.24, 0.14, 0.25]}
            rotation={[-0.82, 0, 0.36]}
            geometry={g.forearm}
            material={shirtMat}
            castShadow={castShadow}
          />
          <mesh
            position={[-0.16, 0.02, 0.38]}
            geometry={g.hand}
            material={skinMat}
            castShadow={castShadow}
          />

          {/* Right Arm resting on knee */}
          <mesh
            position={[0.305, 0.405, 0.07]}
            rotation={[-0.32, 0, 0.08]}
            geometry={g.upperArm}
            material={shirtMat}
            castShadow={castShadow}
          />
          <mesh
            position={[0.24, 0.14, 0.25]}
            rotation={[-0.82, 0, -0.36]}
            geometry={g.forearm}
            material={shirtMat}
            castShadow={castShadow}
          />
          <mesh
            position={[0.16, 0.02, 0.38]}
            geometry={g.hand}
            material={skinMat}
            castShadow={castShadow}
          />

          {/* Head & Hat */}
          <group ref={headRef} position={[0, 0.93, 0.01]}>
            <mesh
              geometry={g.head}
              material={skinMat}
              castShadow={castShadow}
            />

            {/* Expressive Eyes */}
            {isWerewolfAlly && !isGhost ? (
              <>
                <mesh
                  position={[-0.095, 0.02, 0.215]}
                  geometry={g.eyeSclera}
                  material={m.wolfEye}
                />
                <mesh
                  position={[0.095, 0.02, 0.215]}
                  geometry={g.eyeSclera}
                  material={m.wolfEye}
                />
              </>
            ) : (
              <>
                <mesh
                  position={[-0.095, 0.02, 0.213]}
                  geometry={g.eyeSclera}
                  material={isGhost ? m.ghost : m.eyeSclera}
                />
                <mesh
                  position={[-0.095, 0.02, 0.22]}
                  geometry={g.eyePupil}
                  material={isGhost ? m.ghost : m.eyePupil}
                />
                <mesh
                  position={[0.095, 0.02, 0.213]}
                  geometry={g.eyeSclera}
                  material={isGhost ? m.ghost : m.eyeSclera}
                />
                <mesh
                  position={[0.095, 0.02, 0.22]}
                  geometry={g.eyePupil}
                  material={isGhost ? m.ghost : m.eyePupil}
                />
              </>
            )}

            {/* Expressive Eyebrows */}
            <mesh
              position={[-0.095, 0.085, 0.216]}
              rotation={[0, 0, isWerewolfAlly ? -0.24 : 0.06]}
              geometry={g.eyebrow}
              material={isGhost ? m.ghost : m.eyebrow}
            />
            <mesh
              position={[0.095, 0.085, 0.216]}
              rotation={[0, 0, isWerewolfAlly ? 0.24 : -0.06]}
              geometry={g.eyebrow}
              material={isGhost ? m.ghost : m.eyebrow}
            />

            {/* Low-poly Nose */}
            <mesh
              position={[0, -0.04, 0.22]}
              geometry={g.nose}
              material={noseMat}
            />

            <HatMesh
              hatStyle={hatStyle}
              assets={assets}
              hatMat={hatMat}
              isGhost={isGhost}
            />

            {/* Werewolf Ally Low-Poly Wolf Ears */}
            {isWerewolfAlly && !isGhost && (
              <group position={[0, 0.27, -0.02]}>
                <group position={[-0.19, 0, 0]} rotation={[0.1, 0, 0.34]}>
                  <mesh
                    geometry={g.wolfEarOuter}
                    material={m.wolfEarOuter}
                    castShadow
                  />
                  <mesh
                    position={[0, -0.01, 0.032]}
                    geometry={g.wolfEarInner}
                    material={m.wolfEarInner}
                  />
                </group>
                <group position={[0.19, 0, 0]} rotation={[0.1, 0, -0.34]}>
                  <mesh
                    geometry={g.wolfEarOuter}
                    material={m.wolfEarOuter}
                    castShadow
                  />
                  <mesh
                    position={[0, -0.01, 0.032]}
                    geometry={g.wolfEarInner}
                    material={m.wolfEarInner}
                  />
                </group>
              </group>
            )}

            {/* Silencer 3D Padlock & Crossed Tape Seal */}
            {isSilenced && !isGhost && (
              <group position={[0, -0.08, 0.36]}>
                <mesh
                  rotation={[0, 0, Math.PI / 4]}
                  geometry={g.padlockTape}
                  material={m.padlockTape}
                />
                <mesh
                  rotation={[0, 0, -Math.PI / 4]}
                  geometry={g.padlockTape}
                  material={m.padlockTape}
                />
                <mesh
                  position={[0, -0.02, 0.03]}
                  geometry={g.padlockBody}
                  material={m.padlockBody}
                />
                <mesh
                  position={[0, 0.055, 0.03]}
                  geometry={g.padlockShackle}
                  material={m.padlockShackle}
                />
              </group>
            )}
          </group>
        </group>

        {/* Floating 3D Nameplate */}
        <Html
          position={[0, isGhost ? 2.25 : 2.55, 0]}
          center
          distanceFactor={13}
          zIndexRange={[10, 0]}
        >
          <div className="pointer-events-none select-none whitespace-nowrap flex flex-col items-center gap-1">
            {hasBadgeRow && (
              <div className="flex items-center justify-center gap-1 flex-wrap max-w-[200px]">
                {isSpeaking && !isGhost && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-600/90 text-emerald-50 text-[10px] font-bold leading-none shadow border border-emerald-300/70">
                    <Mic className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>Nói</span>
                  </span>
                )}
                {isRevealedMayor && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-500/90 text-slate-950 text-[10px] font-bold leading-none shadow border border-yellow-200/80">
                    <Award className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>Thị Trưởng x2</span>
                  </span>
                )}
                {isLover && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-pink-600/90 text-pink-50 text-[10px] font-bold leading-none shadow border border-pink-300/60">
                    <Heart className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>Cặp Đôi</span>
                  </span>
                )}
                {isSilenced && !isGhost && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-teal-700/90 text-teal-100 text-[10px] font-bold leading-none shadow border border-teal-300/60">
                    <VolumeX className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>Bị câm</span>
                  </span>
                )}
                {isBittenHint && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-red-600/90 text-white text-[10px] font-bold leading-none shadow animate-pulse border border-red-300/60">
                    <Droplet className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>Bị cắn!</span>
                  </span>
                )}
                {isDousedByMe && !isGhost && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-orange-600/90 text-orange-50 text-[10px] font-bold leading-none shadow border border-orange-300/70">
                    <Flame className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>Tẩm xăng</span>
                  </span>
                )}
                {isCharmed && !isGhost && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-fuchsia-600/90 text-fuchsia-50 text-[10px] font-bold leading-none shadow border border-fuchsia-300/70">
                    <Music className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>Mê hoặc</span>
                  </span>
                )}
                {isWerewolfAlly && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-red-700/90 text-red-100 text-[10px] font-bold leading-none shadow border border-red-400/50">
                    <PawPrint className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>Bầy Sói</span>
                  </span>
                )}
                {isGhost && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-sky-900/85 text-sky-200 text-[10px] font-semibold leading-none shadow border border-sky-400/40">
                    <Ghost className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>RIP</span>
                  </span>
                )}
                {revealedInfo && (
                  <span
                    className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold leading-none shadow border"
                    style={{
                      backgroundColor: `${revealedInfo.color}26`,
                      borderColor: `${revealedInfo.color}99`,
                      color: revealedInfo.color,
                    }}
                  >
                    {revealedInfo.name}
                  </span>
                )}
                {voteCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-red-600/90 text-white text-[10px] font-bold leading-none shadow border border-orange-300/50">
                    <Flame className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>{voteCount} phiếu</span>
                  </span>
                )}
              </div>
            )}

            <div
              className={`px-2.5 py-1 rounded-full backdrop-blur-md border shadow-lg flex items-center gap-1.5 text-xs font-semibold ${
                isSelected
                  ? 'bg-amber-950/85 border-amber-400 text-amber-100'
                  : isTargetable && hovered
                    ? 'bg-amber-950/75 border-amber-300/80 text-amber-50'
                    : isMe
                      ? 'bg-slate-900/85 border-sky-400/70 text-white'
                      : 'bg-slate-950/80 border-white/15 text-slate-100'
              } ${isGhost ? 'opacity-85' : ''}`}
            >
              {player.isHost && (
                <Crown className="h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />
              )}
              <span className={isGhost ? 'line-through text-sky-200/90' : ''}>
                {player.name}
              </span>
              {isMe && (
                <span className="px-1.5 py-0.5 rounded bg-sky-500/25 text-sky-300 text-[9px] font-bold uppercase tracking-wide border border-sky-400/40 leading-none">
                  Bạn
                </span>
              )}
              {player.isBot && (
                <span className="px-1 py-0.5 rounded bg-slate-700/80 text-slate-300 text-[9px] font-bold uppercase tracking-wider leading-none">
                  BOT
                </span>
              )}
            </div>
          </div>
        </Html>
      </group>
    </group>
  );
};

export const PlayerAvatar3D = React.memo(PlayerAvatar3DInner);
