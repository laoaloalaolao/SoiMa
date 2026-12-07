import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Eye, RotateCcw } from 'lucide-react';
import { VillageEnvironment } from './VillageEnvironment';
import { PlayerAvatar3D } from './PlayerAvatar3D';
import { SceneEffects3D } from './SceneEffects3D';
import { useCoarseTouch, useDocumentHidden, useReducedMotion } from './sceneAssets';
import { ESC_PRIORITY, useEscapeHandler } from '../../hooks/useEscapeManager';
import { ROLE_INFO } from '../../config/constants';
import type { CampfireSceneProps, Role } from '../../types/game';

export type { CampfireSceneProps };

type OrbitControlsRef = React.ComponentRef<typeof OrbitControls>;

const OVERVIEW_CAMERA_POS = new THREE.Vector3(0, 7.2, 13.0);
const OVERVIEW_TARGET = new THREE.Vector3(0, 1.0, 0);
const DEFAULT_SLEEP_CAMERA_POS = new THREE.Vector3(0, 2.2, 6.2);
const SLEEP_TARGET = new THREE.Vector3(0, -1.5, 0);
const WAKE_TRANSITION_SECONDS = 1.05;
const FOCUS_TRANSITION_SECONDS = 1.15;
const FOCUS_CAMERA_DISTANCE = 2.45;
const FOCUS_CAMERA_ANGLE_RAD = 0.28; // Subtle front-3/4 close-up portrait framing

type CameraTransitionMode = 'none' | 'focus' | 'unfocus' | 'wake';

interface CameraRigProps {
  isSleeping: boolean;
  mySeatPosition: [number, number, number] | null;
  focusedPlayerId?: string | null;
  focusedSeatPosition: [number, number, number] | null;
  onFocusPlayer?: (id: string | null) => void;
  reducedMotion: boolean;
}

const CameraRig: React.FC<CameraRigProps> = React.memo(
  ({
    isSleeping,
    mySeatPosition,
    focusedPlayerId = null,
    focusedSeatPosition,
    reducedMotion,
  }) => {
    const { camera } = useThree();
    const controlsRef = useRef<OrbitControlsRef | null>(null);
    const prevSleepingRef = useRef<boolean>(isSleeping);
    const prevFocusedIdRef = useRef<string | null>(focusedPlayerId);
    const transitionModeRef = useRef<CameraTransitionMode>('none');
    const transitionRemainingRef = useRef<number>(0);

    const sleepCameraPos = useMemo(() => {
      if (!mySeatPosition) {
        return DEFAULT_SLEEP_CAMERA_POS.clone();
      }
      const [sx, , sz] = mySeatPosition;
      const horizontalDist = Math.hypot(sx, sz);
      if (horizontalDist < 0.001) {
        return DEFAULT_SLEEP_CAMERA_POS.clone();
      }
      const desiredRadius = Math.max(5.8, horizontalDist * 1.05);
      return new THREE.Vector3(
        (sx / horizontalDist) * desiredRadius,
        2.2,
        (sz / horizontalDist) * desiredRadius
      );
    }, [mySeatPosition]);

    const focusedCameraView = useMemo(() => {
      if (!focusedPlayerId || !focusedSeatPosition) {
        return null;
      }
      const [px, , pz] = focusedSeatPosition;
      const len = Math.hypot(px, pz);
      const inX = len > 0.001 ? -px / len : 0;
      const inZ = len > 0.001 ? -pz / len : 1;
      const sideX = -inZ;
      const sideZ = inX;
      const cosA = Math.cos(FOCUS_CAMERA_ANGLE_RAD);
      const sinA = Math.sin(FOCUS_CAMERA_ANGLE_RAD);
      const dirX = inX * cosA + sideX * sinA;
      const dirZ = inZ * cosA + sideZ * sinA;

      return {
        position: new THREE.Vector3(
          px + dirX * FOCUS_CAMERA_DISTANCE,
          1.42,
          pz + dirZ * FOCUS_CAMERA_DISTANCE
        ),
        target: new THREE.Vector3(px, 1.18, pz),
      };
    }, [focusedPlayerId, focusedSeatPosition]);

    useEffect(() => {
      if (isSleeping) {
        transitionModeRef.current = 'none';
        transitionRemainingRef.current = 0;
      } else if (prevSleepingRef.current) {
        if (focusedPlayerId && focusedSeatPosition) {
          transitionModeRef.current = 'focus';
          transitionRemainingRef.current = reducedMotion
            ? 0.05
            : FOCUS_TRANSITION_SECONDS;
        } else {
          transitionModeRef.current = 'wake';
          transitionRemainingRef.current = reducedMotion
            ? 0.05
            : WAKE_TRANSITION_SECONDS;
        }
      }
      prevSleepingRef.current = isSleeping;
    }, [isSleeping, focusedPlayerId, focusedSeatPosition, reducedMotion]);

    useEffect(() => {
      if (isSleeping) {
        prevFocusedIdRef.current = focusedPlayerId;
        return;
      }

      if (focusedPlayerId && focusedSeatPosition) {
        if (prevFocusedIdRef.current !== focusedPlayerId) {
          transitionModeRef.current = 'focus';
          transitionRemainingRef.current = reducedMotion
            ? 0.05
            : FOCUS_TRANSITION_SECONDS;
        }
      } else if (prevFocusedIdRef.current && !focusedPlayerId) {
        transitionModeRef.current = 'unfocus';
        transitionRemainingRef.current = reducedMotion
          ? 0.05
          : WAKE_TRANSITION_SECONDS;
      }

      prevFocusedIdRef.current = focusedPlayerId;
    }, [focusedPlayerId, focusedSeatPosition, isSleeping, reducedMotion]);

    const handleControlStart = useCallback(() => {
      transitionModeRef.current = 'none';
      transitionRemainingRef.current = 0;
    }, []);

    useFrame((_, delta) => {
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }
      const controls = controlsRef.current;
      if (!controls) {
        return;
      }

      const step = reducedMotion ? 1 : Math.min(1, delta * 3.5);

      if (isSleeping) {
        camera.position.lerp(sleepCameraPos, step);
        controls.target.lerp(SLEEP_TARGET, step);
        controls.update();
        return;
      }

      const mode = transitionModeRef.current;
      if (mode === 'focus' && focusedCameraView && transitionRemainingRef.current > 0) {
        transitionRemainingRef.current = Math.max(0, transitionRemainingRef.current - delta);
        const focusStep = reducedMotion ? 1 : Math.min(1, delta * 4.5);
        camera.position.lerp(focusedCameraView.position, focusStep);
        controls.target.lerp(focusedCameraView.target, focusStep);
        controls.update();

        if (
          camera.position.distanceTo(focusedCameraView.position) < 0.03 &&
          controls.target.distanceTo(focusedCameraView.target) < 0.03
        ) {
          transitionModeRef.current = 'none';
          transitionRemainingRef.current = 0;
        }
        return;
      }

      if (
        (mode === 'unfocus' || mode === 'wake') &&
        transitionRemainingRef.current > 0
      ) {
        transitionRemainingRef.current = Math.max(0, transitionRemainingRef.current - delta);
        const wakeStep = reducedMotion ? 1 : Math.min(1, delta * 4.2);
        camera.position.lerp(OVERVIEW_CAMERA_POS, wakeStep);
        controls.target.lerp(OVERVIEW_TARGET, wakeStep);
        controls.update();

        if (
          camera.position.distanceTo(OVERVIEW_CAMERA_POS) < 0.05 &&
          controls.target.distanceTo(OVERVIEW_TARGET) < 0.05
        ) {
          transitionModeRef.current = 'none';
          transitionRemainingRef.current = 0;
        }
      }
    });

    return (
      <OrbitControls
        ref={controlsRef}
        enabled={!isSleeping}
        enablePan={false}
        minDistance={2.2}
        maxDistance={22}
        minPolarAngle={0.3}
        maxPolarAngle={Math.PI / 2 - 0.08}
        enableDamping={!reducedMotion}
        dampingFactor={0.08}
        target={[0, 1.0, 0]}
        onStart={handleControlStart}
      />
    );
  }
);

export const CampfireScene: React.FC<CampfireSceneProps> = ({
  room,
  privateState,
  myPlayerId,
  selectedTargetIds,
  hunterShotEffect,
  reviveEffects = [],
  speakingPeers,
  onSelectPlayer,
  focusedPlayerId = null,
  onFocusPlayer,
}) => {
  const reducedMotion = useReducedMotion();
  const isPageHidden = useDocumentHidden();
  const isMobileTouch = useCoarseTouch();

  const isNight = room.phase.startsWith('NIGHT_');

  const me = useMemo(
    () => room.players.find((player) => player.id === myPlayerId),
    [room.players, myPlayerId]
  );

  const isSleeping =
    isNight && Boolean(me?.isAlive) && !privateState?.nightPrompt?.active;

  const seatGeometryCacheRef = useRef<
    Map<string, { position: [number, number, number]; rotationY: number }>
  >(new Map());

  const seatedPlayers = useMemo(() => {
    const sorted = [...room.players].sort((a, b) => a.seatIndex - b.seatIndex);
    const total = Math.max(sorted.length, 1);
    const radius = Math.max(4.6, Math.min(8.4, 3.6 + sorted.length * 0.24));
    const cache = seatGeometryCacheRef.current;

    return sorted.map((player, index) => {
      const cacheKey = `${total}:${index}`;
      let seatGeom = cache.get(cacheKey);
      if (!seatGeom) {
        const angle = (index / total) * Math.PI * 2;
        const x = Math.sin(angle) * radius;
        const z = Math.cos(angle) * radius;
        const rotationY = Math.atan2(-x, -z);
        seatGeom = {
          position: [x, 0, z],
          rotationY,
        };
        cache.set(cacheKey, seatGeom);
      }
      return {
        player,
        position: seatGeom.position,
        rotationY: seatGeom.rotationY,
      };
    });
  }, [room.players]);

  const seatedEffectPositions = useMemo(
    () =>
      seatedPlayers.map((s) => ({
        playerId: s.player.id,
        position: s.position,
      })),
    [seatedPlayers]
  );

  const mySeatPosition = useMemo(() => {
    const found = seatedPlayers.find((entry) => entry.player.id === myPlayerId);
    return found ? found.position : null;
  }, [seatedPlayers, myPlayerId]);

  const focusedEntry = useMemo(() => {
    if (!focusedPlayerId) return null;
    return seatedPlayers.find((entry) => entry.player.id === focusedPlayerId) ?? null;
  }, [seatedPlayers, focusedPlayerId]);

  useEscapeHandler(
    Boolean(focusedPlayerId && onFocusPlayer && !isSleeping),
    ESC_PRIORITY.CAMERA,
    () => onFocusPlayer?.(null)
  );

  const checkTargetable = useCallback(
    (playerId: string, isAlive: boolean): boolean => {
      // NIGHT_MEDIUM dead-player targeting (C4)
      if (room.phase === 'NIGHT_MEDIUM') {
        if (
          privateState?.role !== 'MEDIUM' ||
          !me?.isAlive ||
          isAlive
        ) {
          return false;
        }
        const prompt = privateState.nightPrompt;
        if (!prompt?.active || prompt.submitted) {
          return false;
        }
        const disabledIds = prompt.disabledTargetIds ?? [];
        return !disabledIds.includes(playerId);
      }

      // All other phases disallow dead targets
      if (!isAlive) {
        return false;
      }

      if (room.phase === 'HUNTER_SHOT') {
        return Boolean(privateState?.canHunterShoot) && playerId !== myPlayerId;
      }

      if (room.phase === 'DAY_VOTING') {
        return Boolean(me?.isAlive) && playerId !== myPlayerId;
      }

      if (isNight) {
        const prompt = privateState?.nightPrompt;
        if (!prompt?.active || (prompt.submitted && room.phase !== 'NIGHT_WEREWOLF')) {
          return false;
        }
        const disabledIds = prompt.disabledTargetIds ?? [];
        return !disabledIds.includes(playerId);
      }

      return false;
    },
    [
      room.phase,
      me?.isAlive,
      isNight,
      privateState?.role,
      privateState?.nightPrompt,
      privateState?.canHunterShoot,
      myPlayerId,
    ]
  );

  const checkWerewolfAlly = useCallback(
    (playerId: string, revealedRole?: CampfireSceneProps['room']['players'][number]['revealedRole']): boolean => {
      if (privateState?.isWolfPack) {
        if (playerId === myPlayerId) {
          return true;
        }
        if ((privateState.werewolfTeammateIds ?? []).includes(playerId)) {
          return true;
        }
      }
      if (room.phase === 'GAME_OVER' && revealedRole) {
        return Boolean(ROLE_INFO[revealedRole]?.isWolfPack);
      }
      return false;
    },
    [privateState?.isWolfPack, privateState?.werewolfTeammateIds, myPlayerId, room.phase]
  );

  const checkBittenHint = useCallback(
    (playerId: string): boolean => {
      if (privateState?.role !== 'WITCH' || !privateState.nightPrompt?.active) {
        return false;
      }
      const bittenList = privateState.nightPrompt.bittenPlayerIds ?? [];
      return (
        privateState.nightPrompt.bittenPlayerId === playerId ||
        bittenList.includes(playerId)
      );
    },
    [privateState?.role, privateState?.nightPrompt]
  );

  const dousedSet = useMemo(() => {
    if (privateState?.role !== 'ARSONIST') return new Set<string>();
    return new Set(privateState.dousedPlayerIds ?? []);
  }, [privateState?.role, privateState?.dousedPlayerIds]);

  // Cap full multi-mesh/GLB signature summons to at most 4 simultaneous players
  // (prioritizing local player & focused player) to prevent GPU overdraw & visual clutter
  const fullSkillVfxPlayerIds = useMemo(() => {
    const MAX_FULL_SKILL_VFX = 4;
    const activeIds: string[] = [];
    for (const p of room.players) {
      const emote = p.appearance?.auraEmote;
      if (emote && emote !== 'none') {
        activeIds.push(p.id);
      }
    }
    const allowed = new Set<string>();
    if (myPlayerId && activeIds.includes(myPlayerId)) allowed.add(myPlayerId);
    if (focusedPlayerId && activeIds.includes(focusedPlayerId)) allowed.add(focusedPlayerId);
    for (const id of activeIds) {
      if (allowed.size >= MAX_FULL_SKILL_VFX) break;
      allowed.add(id);
    }
    return allowed;
  }, [room.players, myPlayerId, focusedPlayerId]);

  const charmedSet = useMemo(() => {
    if (privateState?.role !== 'PIPER' && !privateState?.isCharmed) {
      return new Set<string>();
    }
    const ids = new Set(privateState?.charmedPeerIds ?? []);
    if (privateState?.isCharmed && myPlayerId) {
      ids.add(myPlayerId);
    }
    return ids;
  }, [privateState?.role, privateState?.isCharmed, privateState?.charmedPeerIds, myPlayerId]);

  const activeEventTheme = room.activeEvent?.visualTheme ?? null;
  const isGameOver = room.phase === 'GAME_OVER';
  const isBloodMoon = activeEventTheme === 'BLOOD_MOON';

  return (
    <div className="relative h-full w-full overflow-hidden touch-none select-none">
      <Canvas
        frameloop={isPageHidden ? 'never' : 'always'}
        shadows={reducedMotion ? false : { type: THREE.PCFShadowMap }}
        dpr={reducedMotion || isMobileTouch ? 1 : [1, 1.5]}
        gl={{ antialias: !reducedMotion, powerPreference: 'high-performance' }}
        camera={{ fov: 50, near: 0.1, far: 120, position: [0, 7.2, 13.0] }}
      >
        <VillageEnvironment
          isNight={isNight}
          playerCount={room.players.length}
          activeEventTheme={activeEventTheme}
          reducedMotion={reducedMotion}
          isMobile={isMobileTouch}
        />

        {seatedPlayers.map(({ player, position, rotationY }) => {
          const mePlayer = room.players.find((pl) => pl.id === myPlayerId);
          const isDeadSpectator = Boolean(
            mePlayer && !mePlayer.isAlive && room.phase !== 'LOBBY'
          );
          const effectiveRevealedRole =
            player.revealedRole ??
            (isDeadSpectator ? (privateState?.spectatorRoles?.[player.id] ?? null) : null);
          const effectivePlayer =
            effectiveRevealedRole !== player.revealedRole
              ? { ...player, revealedRole: effectiveRevealedRole }
              : player;
          const isTargetable = checkTargetable(player.id, player.isAlive);
          const isWerewolfAlly = checkWerewolfAlly(player.id, effectiveRevealedRole);
          const isBittenHint = checkBittenHint(player.id);
          const isSilenced =
            !isNight &&
            (room.silencedPlayerId === player.id || Boolean(player.isSilenced)) &&
            player.isAlive;
          const isLover = Boolean(
            privateState?.loverId &&
              (player.id === privateState.loverId || player.id === myPlayerId)
          );
          const isDousedByMe = dousedSet.has(player.id);
          const isCharmed = charmedSet.has(player.id);
          const isRevealedMayor =
            player.revealedRole === 'MAYOR' ||
            Boolean(player.isMayorRevealed) ||
            room.revealedMayorId === player.id;
          const isSpeaking = Boolean(speakingPeers?.[player.id]);
          let knownWolfRole: Role | null = null;
          if (
            player.id === myPlayerId &&
            privateState?.isWolfPack &&
            privateState.role
          ) {
            knownWolfRole = privateState.role;
          } else if (
            player.revealedRole &&
            ROLE_INFO[player.revealedRole]?.isWolfPack
          ) {
            knownWolfRole = player.revealedRole;
          }

          return (
            <PlayerAvatar3D
              key={player.id}
              player={effectivePlayer}
              position={position}
              rotationY={rotationY}
              isMe={player.id === myPlayerId}
              isSelected={selectedTargetIds.includes(player.id)}
              isTargetable={isTargetable}
              isWerewolfAlly={isWerewolfAlly}
              isBittenHint={isBittenHint}
              isSilenced={isSilenced}
              isLover={isLover}
              isDousedByMe={isDousedByMe}
              isCharmed={isCharmed}
              isRevealedMayor={isRevealedMayor}
              isSpeaking={isSpeaking}
              reducedMotion={reducedMotion}
              isNight={isNight}
              isGameOver={isGameOver}
              isBloodMoon={isBloodMoon}
              knownWolfRole={knownWolfRole}
              voteCount={player.votesReceived ?? 0}
              simplifySkillVfx={Boolean(
                player.appearance?.auraEmote &&
                  player.appearance.auraEmote !== 'none' &&
                  !fullSkillVfxPlayerIds.has(player.id)
              )}
              onSelect={onSelectPlayer}
            />
          );
        })}

        <SceneEffects3D
          seatedPlayers={seatedEffectPositions}
          myPlayerId={myPlayerId}
          loverId={privateState?.loverId ?? null}
          hunterShotEffect={hunterShotEffect}
          reviveEffects={reviveEffects}
          activeEventTheme={activeEventTheme}
          reducedMotion={reducedMotion}
        />

        <CameraRig
          isSleeping={isSleeping}
          mySeatPosition={mySeatPosition}
          focusedPlayerId={focusedEntry ? focusedEntry.player.id : null}
          focusedSeatPosition={focusedEntry ? focusedEntry.position : null}
          onFocusPlayer={onFocusPlayer}
          reducedMotion={reducedMotion}
        />
      </Canvas>

      {focusedEntry && !isSleeping && (
        <div className="pointer-events-none absolute inset-x-0 top-3 z-[25] flex justify-center px-3">
          <button
            type="button"
            data-testid="scene-exit-focus-pill"
            data-keep-ink="true"
            onClick={() => onFocusPlayer?.(null)}
            className="pointer-events-auto inline-flex min-h-[36px] max-w-[92vw] items-center gap-2 rounded-xl border-2 border-[#241C14] bg-[#FCE8A6] px-3.5 py-1.5 text-xs font-extrabold text-[#241C14] shadow-paper-sm transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[1px] active:translate-y-[1px] animate-panel-in"
          >
            <Eye className="h-3.5 w-3.5 shrink-0 text-[#5C3B04]" aria-hidden="true" />
            <span className="truncate">
              Đang soi: {focusedEntry.player.name} · Quay lại (Esc)
            </span>
            <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[#5C3B04]" aria-hidden="true" />
          </button>
        </div>
      )}

      {isSleeping && (
        <div
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#14110E]/75 transition-opacity duration-500"
          aria-live="polite"
        >
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-[#5A4A35] bg-[#1A1612]/95 px-6 py-5 text-center shadow-paper-lg">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#E5B33A] bg-[#282114]">
              <svg
                className="h-8 w-8 text-[#F7DA7E]"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
              </svg>
            </div>
            <p className="max-w-md font-display text-base font-extrabold tracking-wide text-[#F4EDE0] sm:text-lg">
              Màn đêm buông xuống... Bạn đang nhắm mắt ngủ
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
