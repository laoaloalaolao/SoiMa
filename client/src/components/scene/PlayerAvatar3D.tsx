import React, { useEffect, useRef, useState } from 'react';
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
  Sparkles,
  VolumeX,
} from 'lucide-react';
import * as THREE from 'three';
import type {
  AuraEmoteId,
  AuraPoseId,
  CharacterSkinId,
  PublicPlayer,
  Role,
} from '../../types/game';
import { AURA_EMOTE_OPTIONS, ROLE_INFO } from '../../config/constants';
import { useSceneAssets } from './sceneAssets';
import { ModelErrorBoundary } from './glbModels';
import { ClassicCharacterRig } from './ClassicCharacterRig';
import { WerewolfModel3D } from './WerewolfModel3D';
import { ModelAvatar3D } from './ModelAvatar3D';
import { AuraEffects3D } from './AuraEffects3D';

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
  isNight?: boolean;
  isGameOver?: boolean;
  isBloodMoon?: boolean;
  knownWolfRole?: Role | null;
  voteCount: number;
  simplifySkillVfx?: boolean;
  onSelect?: (playerId: string) => void;
}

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
  isNight = false,
  isGameOver = false,
  isBloodMoon = false,
  knownWolfRole = null,
  voteCount,
  simplifySkillVfx = false,
  onSelect,
}) => {
  const assets = useSceneAssets();

  const bodyRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const speakingRingRef = useRef<THREE.Mesh>(null);
  const speakingRingMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const wispGroupRef = useRef<THREE.Group>(null);
  const dousedDropRef = useRef<THREE.Group>(null);

  const [hovered, setHovered] = useState(false);
  const hoveredRef = useRef(false);

  const isGhost = !player.isAlive;
  const seatPhase = player.seatIndex * 1.37;
  const revealedInfo = player.revealedRole
    ? ROLE_INFO[player.revealedRole]
    : null;

  const showWerewolfForm =
    (Boolean(isNight) && isWerewolfAlly && !isGhost) ||
    (Boolean(isGameOver) && isWerewolfAlly) ||
    (isGhost &&
      Boolean(player.revealedRole && ROLE_INFO[player.revealedRole]?.isWolfPack));

  const glbCharacterModel =
    player.appearance.characterModel &&
    player.appearance.characterModel !== 'classic'
      ? player.appearance.characterModel
      : null;

  const characterSkin: CharacterSkinId = player.appearance.characterSkin ?? 'none';
  const characterForm = player.appearance.characterForm ?? 0;
  const isSlimeForm = characterSkin === 'rimuru_tempest' && characterForm === 0;
  const auraPose: AuraPoseId = player.appearance.auraPose ?? 'none';
  const auraEmote: AuraEmoteId = player.appearance.auraEmote ?? 'none';

  const emoteMeta =
    auraEmote !== 'none'
      ? AURA_EMOTE_OPTIONS.find((item) => item.value === auraEmote) ?? null
      : null;
  const activeEmoteMeta =
    emoteMeta && !emoteMeta.isFormToggle ? emoteMeta : null;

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

    if (
      speakingRingRef.current &&
      speakingRingMatRef.current &&
      isSpeaking &&
      !isGhost
    ) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 8.5);
      const scale = reducedMotion ? 1.04 : 1 + pulse * 0.18;
      speakingRingRef.current.scale.set(scale, scale, 1);
      speakingRingMatRef.current.opacity = 0.45 + pulse * 0.45;
    }

    if (wispGroupRef.current && isGhost) {
      wispGroupRef.current.rotation.y =
        t * (reducedMotion ? 0.25 : 1.15) + seatPhase;
      wispGroupRef.current.position.y =
        0.52 + Math.sin(t * 2.4 + seatPhase) * 0.08 * motionScale;
    }

    if (dousedDropRef.current && isDousedByMe) {
      dousedDropRef.current.position.y =
        0.38 + Math.sin(t * 3.2 + seatPhase) * 0.06 * motionScale;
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

  if (!assets) {
    return null;
  }

  const { geometries: g, materials: m } = assets;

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
    isSpeaking ||
    Boolean(activeEmoteMeta);

  const classicFallback = (
    <ClassicCharacterRig
      appearance={player.appearance}
      characterForm={characterForm}
      isGhost={isGhost}
      isWerewolfAlly={isWerewolfAlly}
      isRevealedMayor={isRevealedMayor}
      isSilenced={isSilenced}
      isSpeaking={isSpeaking}
      reducedMotion={reducedMotion}
      seatPhase={seatPhase}
    />
  );

  const isElevatedPose =
    auraPose === 'piccolo_aura' ||
    auraPose === 'monarch_arise' ||
    auraPose === 'infinity_hover';
  const isElevatedEmote =
    auraEmote === 'heartburn_float' ||
    auraEmote === 'monarch_domain' ||
    auraEmote === 'frieren_zoltraak' ||
    auraEmote === 'gojo_infinite_void' ||
    auraEmote === 'sjw_arise_shadow' ||
    auraEmote === 'aizen_kurohitsugi';
  const isTallSkin =
    characterSkin === 'piccolo' ||
    characterSkin === 'gohan' ||
    characterSkin === 'gojo' ||
    characterSkin === 'batman' ||
    characterSkin === 'megumin' ||
    characterSkin === 'hu_tao' ||
    characterSkin === 'kurumi_tokisaki' ||
    characterSkin === 'raiden_shogun' ||
    characterSkin === 'zero_two' ||
    characterSkin === 'astolfo';

  let nameplateY = isGhost
    ? 2.25
    : showWerewolfForm
      ? 2.18
      : isSlimeForm
        ? 1.65
        : 2.55;
  if (!isGhost && !showWerewolfForm && !isSlimeForm) {
    if (isElevatedPose || isElevatedEmote) {
      nameplateY += 0.25;
    }
    if (isTallSkin) {
      nameplateY += 0.15;
    }
    nameplateY = Math.min(2.95, nameplateY);
  } else if (isGhost && !showWerewolfForm && isTallSkin) {
    nameplateY += 0.15;
  }

  const isSeatedKayKit =
    !showWerewolfForm &&
    !isGhost &&
    characterSkin === 'none' &&
    (glbCharacterModel === 'rogue' ||
      glbCharacterModel === 'mage' ||
      glbCharacterModel === 'barbarian') &&
    auraPose === 'none' &&
    auraEmote === 'none';

  const ringZ = showWerewolfForm ? 0.28 : isSeatedKayKit ? 0.12 : 0.02;
  const logBenchZ = isSeatedKayKit ? 0 : -0.82;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Ground Selection / Highlight Ring (kept mounted for zero alloc) */}
      <mesh
        ref={ringRef}
        visible={showRing}
        position={[0, 0.03, ringZ]}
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
        position={[0, 0.045, ringZ]}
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
        position={[0, 0.036, ringZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={g.auraRing}
        material={m.charmedAura}
      />

      {/* Arsonist Doused Amber Ring & Floating Oil-Drop Flame */}
      <group visible={isDousedByMe && !isGhost}>
        <mesh
          position={[0, 0.04, ringZ]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={g.auraRing}
          material={m.dousedAura}
        />
        <group ref={dousedDropRef} position={[0.62, 0.38, ringZ + 0.12]}>
          <mesh geometry={g.dousedDropBase} material={m.dousedFlame} />
          <mesh
            position={[0, 0.09, 0]}
            geometry={g.dousedDrop}
            material={m.dousedFlame}
          />
        </group>
      </group>

      {/* Wooden Log Bench: under seated KayKit rigs (z=0), or behind standing VRM/werewolf avatars (z=-0.82) for zero shin/cape clipping */}
      <group position={[0, 0.28, logBenchZ]}>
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

      {/* Active Character Rig: Werewolf GLB / Humanoid GLB / Classic Low-Poly */}
      <group
        ref={bodyRef}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        {showWerewolfForm ? (
          <>
            <ModelErrorBoundary fallback={classicFallback}>
              <React.Suspense fallback={classicFallback}>
                <WerewolfModel3D
                  wolfStyle={player.appearance.wolfStyle}
                  roleOverride={knownWolfRole}
                  isGhost={isGhost}
                  isSelected={isSelected}
                  isHovered={hovered && isTargetable}
                  isSpeaking={isSpeaking}
                  isBloodMoon={isBloodMoon}
                  reducedMotion={reducedMotion}
                  seatPhase={seatPhase}
                  position={[0, 0, 0.34]}
                />
              </React.Suspense>
            </ModelErrorBoundary>
            {auraEmote !== 'none' && (
              <AuraEffects3D
                mode="wolf_pulse_only"
                auraEmote={auraEmote}
                isGhost={isGhost}
                reducedMotion={reducedMotion}
                simplifySkillVfx={simplifySkillVfx}
                seatPhase={seatPhase}
                centerZ={0.34}
              />
            )}
          </>
        ) : glbCharacterModel && characterSkin === 'none' ? (
          <ModelErrorBoundary resetKey={glbCharacterModel} fallback={classicFallback}>
            <React.Suspense fallback={null}>
              <ModelAvatar3D
                modelId={glbCharacterModel}
                shirtColor={player.appearance.shirtColor}
                skinColor={player.appearance.skinColor}
                hatStyle={player.appearance.hatStyle}
                hatColor={player.appearance.hatColor}
                accessory={player.appearance.accessory}
                characterSkin={characterSkin}
                characterForm={characterForm}
                auraPose={auraPose}
                auraEmote={auraEmote}
                isGhost={isGhost}
                isSelected={isSelected}
                isSpeaking={isSpeaking}
                isRevealedMayor={isRevealedMayor}
                isSilenced={isSilenced}
                isWerewolfAlly={isWerewolfAlly}
                reducedMotion={reducedMotion}
                seatPhase={seatPhase}
              />
            </React.Suspense>
          </ModelErrorBoundary>
        ) : (
          classicFallback
        )}

        {/* Floating 3D Nameplate */}
        <Html
          position={[0, nameplateY, 0]}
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
                {activeEmoteMeta && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none shadow border"
                    style={{
                      backgroundColor: 'rgba(20, 16, 13, 0.90)',
                      borderColor: `${activeEmoteMeta.accentColor}cc`,
                      color: '#FAF3E6',
                    }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: activeEmoteMeta.accentColor }}
                      aria-hidden="true"
                    />
                    {activeEmoteMeta.trackId ? (
                      <Music className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{activeEmoteMeta.label}</span>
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
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold leading-none shadow border"
                    style={{
                      backgroundColor: 'rgba(20, 16, 13, 0.90)',
                      borderColor: `${revealedInfo.color}cc`,
                      color: '#FAF3E6',
                    }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: revealedInfo.color }}
                      aria-hidden="true"
                    />
                    <span>{revealedInfo.name}</span>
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
              data-keep-ink={isSelected ? 'true' : undefined}
              className={`px-2.5 py-1 rounded-lg border-2 shadow-paper-xs flex items-center gap-1.5 text-xs font-extrabold ${
                isSelected
                  ? 'bg-[#FCE8A6] border-[#241C14] text-[#241C14]'
                  : isTargetable && hovered
                    ? 'bg-[#FFF5D6] border-[#C9921F] text-[#241C14]'
                    : isMe
                      ? 'bg-[#DDF5E9] border-[#1F8260] text-[#145940]'
                      : 'bg-[#FFFCF5] border-[#241C14] text-[#241C14]'
              } ${isGhost ? 'opacity-80' : ''}`}
            >
              {player.isHost && (
                <Crown className="h-3 w-3 shrink-0 text-[#8F5E08]" aria-hidden="true" />
              )}
              <span className={isGhost ? 'line-through text-[#786753]' : ''}>
                {player.name}
              </span>
              {isMe && (
                <span className="px-1.5 py-0.5 rounded bg-[#1F8260] text-white text-[9px] font-extrabold uppercase tracking-wide leading-none">
                  Bạn
                </span>
              )}
              {player.isBot && (
                <span className="px-1 py-0.5 rounded border border-[#241C14] bg-[#EDE1C9] text-[#584836] text-[9px] font-extrabold uppercase tracking-wider leading-none">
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
