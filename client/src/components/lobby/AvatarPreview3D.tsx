import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Dices,
  Maximize2,
  Music,
  Pause,
  PawPrint,
  RefreshCw,
  Rotate3d,
  RotateCcw,
  RotateCw,
  Sparkles,
  Square,
  User,
  Volume2,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as THREE from 'three';
import type {
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  CharacterModelId,
  CharacterSkinId,
  PlayerAppearance,
} from '../../types/game';
import {
  AURA_EMOTE_OPTIONS,
  AURA_POSE_OPTIONS,
  CHARACTER_MODEL_OPTIONS,
  CHARACTER_SIGNATURE_META,
  CHARACTER_SKIN_OPTIONS,
  DUAL_FORM_SKINS,
  EMOTE_MUSIC_TRACKS,
  WOLF_STYLE_OPTIONS,
  isDualFormSkin,
} from '../../config/constants';
import type { EmoteMusicSnapshot } from '../../services/emoteMusicService';
import { emoteVoiceService } from '../../services/emoteVoiceService';
import { useMysticApp } from '../ui/MysticPrimitives';
import { ModelErrorBoundary } from '../scene/glbModels';
import { ClassicCharacterRig } from '../scene/ClassicCharacterRig';
import { ModelAvatar3D } from '../scene/ModelAvatar3D';
import { WerewolfModel3D } from '../scene/WerewolfModel3D';
import { useDocumentHidden, useReducedMotion, useSceneAssets } from '../scene/sceneAssets';

export type PreviewCameraPresetId = 'full' | 'bust' | 'face';

interface CameraPresetConfig {
  id: PreviewCameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Readonly<Record<PreviewCameraPresetId, CameraPresetConfig>> = {
  full: {
    id: 'full',
    label: 'Toàn thân',
    position: [0, 1.55, 4.15],
    target: [0, 0.05, 0],
  },
  bust: {
    id: 'bust',
    label: 'Bán thân',
    position: [0, 1.38, 2.35],
    target: [0, 0.36, 0],
  },
  face: {
    id: 'face',
    label: 'Cận mặt',
    position: [0, 1.48, 1.42],
    target: [0, 0.56, 0],
  },
};

const PRESET_ORDER: readonly PreviewCameraPresetId[] = ['full', 'bust', 'face'];
const MIN_ZOOM_DISTANCE = 1.15;
const MAX_ZOOM_DISTANCE = 6.2;
const ZOOM_SPEED = 0.95;

type OrbitControlsRef = React.ComponentRef<typeof OrbitControls>;

interface CameraActionCommand {
  id: number;
  kind: 'preset' | 'zoom';
  preset?: PreviewCameraPresetId;
  zoomFactor?: number;
}

export interface AvatarPreview3DProps {
  appearance: PlayerAppearance;
  name: string;
  previewMode?: 'human' | 'wolf';
  onChangePreviewMode?: (mode: 'human' | 'wolf') => void;
  onRandomize?: () => void;
  onAppearanceChange?: (next: PlayerAppearance) => void;
  onSelectEmote?: (emoteId: AuraEmoteId) => void;
  emoteMusicSnapshot?: EmoteMusicSnapshot;
  compactLayout?: boolean;
}

interface BloodMoonSigilRingProps {
  reducedMotion: boolean;
}

const BloodMoonSigilRing: React.FC<BloodMoonSigilRingProps> = React.memo(({ reducedMotion }) => {
  const runeRef = useRef<THREE.Mesh>(null);
  const outerMatRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame((state, delta) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (reducedMotion) return;

    if (runeRef.current) {
      runeRef.current.rotation.z += Math.min(delta, 0.05) * 0.35;
    }
    if (outerMatRef.current) {
      outerMatRef.current.opacity = 0.58 + Math.sin(state.clock.elapsedTime * 2.4) * 0.2;
    }
  });

  return (
    <group position={[0, 0.014, 0.05]}>
      {/* Soft crimson under-glow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]}>
        <circleGeometry args={[1.1, 32]} />
        <meshBasicMaterial
          color="#be123c"
          transparent
          opacity={0.18}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Outer blood-moon sigil ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.92, 1.04, 40]} />
        <meshBasicMaterial
          ref={outerMatRef}
          color="#f43f5e"
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Rotating hexagonal arcane rune ring */}
      <mesh ref={runeRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <ringGeometry args={[0.74, 0.87, 6]} />
        <meshBasicMaterial
          color="#fb7185"
          transparent
          opacity={0.28}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Crisp inner crimson circle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[0.64, 0.69, 32]} />
        <meshBasicMaterial
          color="#fda4af"
          transparent
          opacity={0.5}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
});

interface WolfFallbackPlaceholderProps {
  reducedMotion: boolean;
}

const WolfFallbackPlaceholder: React.FC<WolfFallbackPlaceholderProps> = React.memo(
  ({ reducedMotion }) => {
    const groupRef = useRef<THREE.Group>(null);

    useFrame((state) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!groupRef.current || reducedMotion) return;
      groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 2.2) * 0.03;
    });

    return (
      <group ref={groupRef} position={[0, 0, 0.05]}>
        {/* Stylized low-poly werewolf silhouette fallback */}
        <mesh position={[0, 0.62, -0.02]} castShadow>
          <boxGeometry args={[0.52, 0.48, 0.92]} />
          <meshStandardMaterial color="#334155" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 0.96, 0.42]} castShadow>
          <boxGeometry args={[0.38, 0.34, 0.44]} />
          <meshStandardMaterial color="#1e293b" roughness={0.82} flatShading />
        </mesh>
        {/* Snout */}
        <mesh position={[0, 0.9, 0.72]} castShadow>
          <boxGeometry args={[0.2, 0.16, 0.24]} />
          <meshStandardMaterial color="#475569" roughness={0.85} flatShading />
        </mesh>
        {/* Ears */}
        <mesh position={[-0.14, 1.24, 0.34]} rotation={[0.15, 0, 0.12]} castShadow>
          <coneGeometry args={[0.08, 0.24, 4]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0.14, 1.24, 0.34]} rotation={[0.15, 0, -0.12]} castShadow>
          <coneGeometry args={[0.08, 0.24, 4]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} flatShading />
        </mesh>
        {/* Glowing crimson eyes */}
        <mesh position={[-0.09, 1.0, 0.65]}>
          <boxGeometry args={[0.06, 0.04, 0.03]} />
          <meshStandardMaterial
            color="#f43f5e"
            emissive="#f43f5e"
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0.09, 1.0, 0.65]}>
          <boxGeometry args={[0.06, 0.04, 0.03]} />
          <meshStandardMaterial
            color="#f43f5e"
            emissive="#f43f5e"
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </mesh>
        {/* Legs */}
        <mesh position={[-0.16, 0.22, 0.28]} castShadow>
          <boxGeometry args={[0.14, 0.44, 0.16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.88} flatShading />
        </mesh>
        <mesh position={[0.16, 0.22, 0.28]} castShadow>
          <boxGeometry args={[0.14, 0.44, 0.16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.88} flatShading />
        </mesh>
        <mesh position={[-0.16, 0.22, -0.32]} castShadow>
          <boxGeometry args={[0.14, 0.44, 0.16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.88} flatShading />
        </mesh>
        <mesh position={[0.16, 0.22, -0.32]} castShadow>
          <boxGeometry args={[0.14, 0.44, 0.16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.88} flatShading />
        </mesh>
      </group>
    );
  }
);

interface PreviewLightsProps {
  isWolfMode: boolean;
}

const PreviewLights: React.FC<PreviewLightsProps> = React.memo(({ isWolfMode }) => {
  if (isWolfMode) {
    return (
      <>
        <ambientLight intensity={0.42} color="#cbd5e1" />
        <hemisphereLight args={['#93c5fd', '#3b0712', 0.48]} />
        <directionalLight
          position={[1.2, 4.4, 2.4]}
          intensity={1.55}
          color="#93c5fd"
          castShadow
          shadow-mapSize-width={512}
          shadow-mapSize-height={512}
        />
        <pointLight
          position={[-2.0, 1.8, -2.2]}
          intensity={4.5}
          distance={10}
          decay={1.4}
          color="#f43f5e"
        />
        <directionalLight position={[-2.6, 2.4, -2.4]} intensity={1.7} color="#f43f5e" />
        <pointLight
          position={[1.4, 1.0, 2.5]}
          intensity={1.75}
          distance={8}
          decay={1.6}
          color="#fda4af"
        />
      </>
    );
  }

  return (
    <>
      {/* Clean /anime-style 3-Point Cel Lighting (no skin/highlight blowout) */}
      <ambientLight intensity={0.34} color="#cbd5e1" />
      <hemisphereLight args={['#e0f2fe', '#312e81', 0.3]} />
      <directionalLight
        position={[2.4, 3.6, 3.4]}
        intensity={1.08}
        color="#fff7ed"
        castShadow
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
      />
      <directionalLight position={[-2.2, 2.8, -3.2]} intensity={0.95} color="#93c5fd" />
    </>
  );
});

interface PreviewStageProps {
  appearance: PlayerAppearance;
  previewMode: 'human' | 'wolf';
  reducedMotion: boolean;
}

const PreviewStage: React.FC<PreviewStageProps> = React.memo(
  ({ appearance, previewMode, reducedMotion }) => {
    const assets = useSceneAssets();
    const characterModel: CharacterModelId = appearance.characterModel ?? 'classic';
    const characterSkin: CharacterSkinId = appearance.characterSkin ?? 'none';
    const characterForm = appearance.characterForm ?? 0;
    const isSlimeForm = characterSkin === 'rimuru_tempest' && characterForm === 0;
    const isWolfMode = previewMode === 'wolf';
    const showLogSeat = false;

    return (
      <group position={[0, isSlimeForm ? -0.46 : -0.9, 0]}>
        {/* Ground shadow disc */}
        <mesh position={[0, 0.004, 0.05]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[1.05, 28]} />
          <meshBasicMaterial
            color={isWolfMode ? '#140309' : '#020617'}
            transparent
            opacity={isWolfMode ? 0.56 : 0.45}
          />
        </mesh>

        {/* Ground prop */}
        {isWolfMode ? (
          <>
            <mesh position={[0, -0.045, 0.04]} receiveShadow>
              <cylinderGeometry args={[0.94, 1.08, 0.09, 12]} />
              <meshStandardMaterial color="#27272a" roughness={0.94} flatShading />
            </mesh>
            <mesh position={[-0.78, 0.025, -0.34]} rotation={[0.2, 0.5, 0.1]} receiveShadow>
              <dodecahedronGeometry args={[0.13, 0]} />
              <meshStandardMaterial color="#36533e" roughness={0.95} flatShading />
            </mesh>
            <mesh position={[0.8, 0.02, -0.22]} rotation={[0.4, 1.1, -0.2]} receiveShadow>
              <dodecahedronGeometry args={[0.11, 0]} />
              <meshStandardMaterial color="#3f3f46" roughness={0.95} flatShading />
            </mesh>
            <mesh position={[-0.64, 0.015, 0.58]} rotation={[-0.2, 0.8, 0.3]} receiveShadow>
              <dodecahedronGeometry args={[0.09, 0]} />
              <meshStandardMaterial color="#2f4a36" roughness={0.95} flatShading />
            </mesh>
            <BloodMoonSigilRing reducedMotion={reducedMotion} />
          </>
        ) : showLogSeat ? (
          assets && (
            <group position={[0, 0.28, 0]}>
              <mesh
                rotation={[0, 0, Math.PI / 2]}
                geometry={assets.geometries.seatLog}
                material={assets.materials.seatLog}
                castShadow
                receiveShadow
              />
              <mesh
                position={[-0.685, 0, 0]}
                rotation={[0, 0, Math.PI / 2]}
                geometry={assets.geometries.seatLogCap}
                material={assets.materials.seatLogCap}
              />
              <mesh
                position={[0.685, 0, 0]}
                rotation={[0, 0, Math.PI / 2]}
                geometry={assets.geometries.seatLogCap}
                material={assets.materials.seatLogCap}
              />
            </group>
          )
        ) : (
          <group>
            <mesh position={[0, -0.035, 0.02]} receiveShadow>
              <cylinderGeometry args={[0.88, 0.98, 0.07, 16]} />
              <meshStandardMaterial color="#1e2433" roughness={0.92} flatShading />
            </mesh>
            <mesh position={[0, 0.008, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.82, 0.88, 32]} />
              <meshBasicMaterial
                color="#fb923c"
                transparent
                opacity={0.28}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>
        )}

        {/* Active 3D Character or Werewolf */}
        {isWolfMode ? (
          <ModelErrorBoundary
            key={`wolf-${appearance.wolfStyle ?? 'timber'}`}
            fallback={<WolfFallbackPlaceholder reducedMotion={reducedMotion} />}
          >
            <React.Suspense fallback={<WolfFallbackPlaceholder reducedMotion={reducedMotion} />}>
              <WerewolfModel3D
                wolfStyle={appearance.wolfStyle ?? 'timber'}
                reducedMotion={reducedMotion}
                scale={1.12}
                position={[0, 0, 0.05]}
              />
            </React.Suspense>
          </ModelErrorBoundary>
        ) : characterModel !== 'classic' && characterSkin === 'none' ? (
          <ModelErrorBoundary
            key={`human-${characterModel}`}
            fallback={
              <ClassicCharacterRig
                appearance={appearance}
                characterForm={characterForm}
                reducedMotion={reducedMotion}
                previewMode
              />
            }
          >
            <React.Suspense fallback={null}>
              <ModelAvatar3D
                modelId={characterModel}
                shirtColor={appearance.shirtColor}
                skinColor={appearance.skinColor}
                hatStyle={appearance.hatStyle}
                hatColor={appearance.hatColor}
                accessory={appearance.accessory}
                characterSkin={appearance.characterSkin}
                characterForm={characterForm}
                auraPose={appearance.auraPose}
                auraEmote={appearance.auraEmote}
                reducedMotion={reducedMotion}
                previewMode
              />
            </React.Suspense>
          </ModelErrorBoundary>
        ) : (
          <ClassicCharacterRig
            appearance={appearance}
            characterForm={characterForm}
            reducedMotion={reducedMotion}
            previewMode
          />
        )}
      </group>
    );
  }
);

interface PreviewCameraControllerProps {
  command: CameraActionCommand | null;
  initialPreset: PreviewCameraPresetId;
  autoRotate: boolean;
  reducedMotion: boolean;
}

const PreviewCameraController: React.FC<PreviewCameraControllerProps> = React.memo(
  ({ command, initialPreset, autoRotate, reducedMotion }) => {
    const { camera } = useThree();
    const controlsRef = useRef<OrbitControlsRef | null>(null);
    const goalPosRef = useRef<THREE.Vector3>(
      new THREE.Vector3(...CAMERA_PRESETS[initialPreset].position)
    );
    const goalTargetRef = useRef<THREE.Vector3>(
      new THREE.Vector3(...CAMERA_PRESETS[initialPreset].target)
    );
    const isTransitioningRef = useRef<boolean>(false);
    const initializedRef = useRef<boolean>(false);

    useEffect(() => {
      if (initializedRef.current) return;
      initializedRef.current = true;
      const cfg = CAMERA_PRESETS[initialPreset];
      camera.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
      if (controlsRef.current) {
        controlsRef.current.target.set(cfg.target[0], cfg.target[1], cfg.target[2]);
        controlsRef.current.update();
      }
    }, [camera, initialPreset]);

    useEffect(() => {
      if (!command) return;

      if (command.kind === 'preset' && command.preset) {
        const cfg = CAMERA_PRESETS[command.preset];
        goalPosRef.current.set(cfg.position[0], cfg.position[1], cfg.position[2]);
        goalTargetRef.current.set(cfg.target[0], cfg.target[1], cfg.target[2]);
        isTransitioningRef.current = true;
        return;
      }

      if (command.kind === 'zoom' && command.zoomFactor) {
        const controls = controlsRef.current;
        const baseTarget = isTransitioningRef.current
          ? goalTargetRef.current.clone()
          : controls
            ? controls.target.clone()
            : new THREE.Vector3(...CAMERA_PRESETS.full.target);
        const basePos = isTransitioningRef.current
          ? goalPosRef.current.clone()
          : camera.position.clone();

        const offset = basePos.sub(baseTarget);
        if (offset.lengthSq() < 0.0001) {
          offset.set(0, 0.4, 2.5);
        }
        const nextDistance = THREE.MathUtils.clamp(
          offset.length() * command.zoomFactor,
          MIN_ZOOM_DISTANCE,
          MAX_ZOOM_DISTANCE
        );
        offset.normalize().multiplyScalar(nextDistance);

        goalTargetRef.current.copy(baseTarget);
        goalPosRef.current.copy(baseTarget).add(offset);
        isTransitioningRef.current = true;
      }
    }, [camera, command]);

    const handleControlStart = useCallback(() => {
      isTransitioningRef.current = false;
    }, []);

    useFrame((_, delta) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const controls = controlsRef.current;
      if (!controls || !isTransitioningRef.current) return;

      if (reducedMotion) {
        camera.position.copy(goalPosRef.current);
        controls.target.copy(goalTargetRef.current);
        controls.update();
        isTransitioningRef.current = false;
        return;
      }

      const alpha = 1 - Math.exp(-9 * Math.min(delta, 0.05));
      camera.position.lerp(goalPosRef.current, alpha);
      controls.target.lerp(goalTargetRef.current, alpha);
      controls.update();

      if (
        camera.position.distanceTo(goalPosRef.current) < 0.01 &&
        controls.target.distanceTo(goalTargetRef.current) < 0.006
      ) {
        camera.position.copy(goalPosRef.current);
        controls.target.copy(goalTargetRef.current);
        controls.update();
        isTransitioningRef.current = false;
      }
    });

    return (
      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableZoom
        minDistance={MIN_ZOOM_DISTANCE}
        maxDistance={MAX_ZOOM_DISTANCE}
        zoomSpeed={ZOOM_SPEED}
        enableDamping
        dampingFactor={0.08}
        minPolarAngle={Math.PI / 3.4}
        maxPolarAngle={Math.PI / 2.02}
        autoRotate={autoRotate && !reducedMotion}
        autoRotateSpeed={1.6}
        onStart={handleControlStart}
      />
    );
  }
);

interface CameraControlBarProps {
  activePreset: PreviewCameraPresetId;
  autoRotate: boolean;
  isFullscreen: boolean;
  compactLayout?: boolean;
  reducedMotion: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onSelectPreset: (preset: PreviewCameraPresetId) => void;
  onToggleAutoRotate: () => void;
  onResetView: () => void;
  onOpenFullscreen?: () => void;
}

const CameraControlBar: React.FC<CameraControlBarProps> = React.memo(
  ({
    activePreset,
    autoRotate,
    isFullscreen,
    compactLayout = false,
    reducedMotion,
    onZoomIn,
    onZoomOut,
    onSelectPreset,
    onToggleAutoRotate,
    onResetView,
    onOpenFullscreen,
  }) => {
    const toolBtnBase =
      'inline-flex items-center justify-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';

    const horizontalRow = (
      <div
        role="toolbar"
        aria-label="Điều khiển góc nhìn 3D"
        className={`pointer-events-auto flex items-center gap-1 overflow-x-auto max-w-full rounded-2xl border border-violet-500/30 bg-[#0c0e1d]/85 p-1 shadow-lg backdrop-blur-md ${
          compactLayout || isFullscreen ? 'flex' : 'flex md:hidden'
        }`}
      >
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Phóng to (Zoom In)"
          title="Phóng to"
          className={`${toolBtnBase} h-9 w-9 shrink-0 border-violet-500/25 bg-[#13162b]/90 text-[#f1f5f9] hover:border-amber-400/55 hover:text-amber-200`}
        >
          <ZoomIn className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Thu nhỏ (Zoom Out)"
          title="Thu nhỏ"
          className={`${toolBtnBase} h-9 w-9 shrink-0 border-violet-500/25 bg-[#13162b]/90 text-[#f1f5f9] hover:border-amber-400/55 hover:text-amber-200`}
        >
          <ZoomOut className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="mx-0.5 h-5 w-px shrink-0 bg-violet-500/25" aria-hidden="true" />

        {PRESET_ORDER.map((presetId) => {
          const cfg = CAMERA_PRESETS[presetId];
          const active = activePreset === presetId;
          return (
            <button
              key={presetId}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectPreset(presetId)}
              className={`${toolBtnBase} h-9 shrink-0 px-2.5 text-[11px] font-semibold whitespace-nowrap ${
                active
                  ? 'border-amber-400/65 bg-amber-500/20 text-amber-200 shadow-sm'
                  : 'border-transparent text-[#cbd5e1] hover:border-violet-400/40 hover:bg-violet-500/15 hover:text-white'
              }`}
            >
              {cfg.label}
            </button>
          );
        })}

        <span className="mx-0.5 h-5 w-px shrink-0 bg-violet-500/25" aria-hidden="true" />

        <button
          type="button"
          onClick={onToggleAutoRotate}
          disabled={reducedMotion}
          aria-pressed={autoRotate && !reducedMotion}
          aria-label={autoRotate ? 'Tạm dừng tự xoay' : 'Bật tự xoay'}
          title={reducedMotion ? 'Đã tắt theo cài đặt giảm chuyển động' : autoRotate ? 'Tạm dừng tự xoay' : 'Bật tự xoay'}
          className={`${toolBtnBase} h-9 w-9 shrink-0 ${
            autoRotate && !reducedMotion
              ? 'border-violet-400/60 bg-violet-500/25 text-violet-100'
              : 'border-violet-500/25 bg-[#13162b]/90 text-[#cbd5e1] hover:text-white'
          } disabled:opacity-45`}
        >
          {autoRotate && !reducedMotion ? (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onResetView}
          aria-label="Đặt lại góc nhìn"
          title="Đặt lại góc nhìn"
          className={`${toolBtnBase} h-9 w-9 shrink-0 border-violet-500/25 bg-[#13162b]/90 text-[#cbd5e1] hover:border-amber-400/55 hover:text-amber-200`}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        {!isFullscreen && onOpenFullscreen && (
          <button
            type="button"
            onClick={onOpenFullscreen}
            aria-label="Xem toàn màn hình"
            title="Xem toàn màn hình"
            className={`${toolBtnBase} h-9 w-9 shrink-0 border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25`}
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    );

    const desktopVerticalPill = (
      <div
        role="toolbar"
        aria-label="Điều khiển góc nhìn 3D"
        className="pointer-events-auto absolute right-2.5 top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-1 rounded-2xl border border-violet-500/30 bg-[#0c0e1d]/85 p-1.5 shadow-xl backdrop-blur-md md:flex"
      >
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Phóng to (Zoom In)"
            title="Phóng to"
            className={`${toolBtnBase} h-9 w-9 border-violet-500/25 bg-[#13162b]/90 text-[#f1f5f9] hover:border-amber-400/55 hover:text-amber-200`}
          >
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Thu nhỏ (Zoom Out)"
            title="Thu nhỏ"
            className={`${toolBtnBase} h-9 w-9 border-violet-500/25 bg-[#13162b]/90 text-[#f1f5f9] hover:border-amber-400/55 hover:text-amber-200`}
          >
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="h-px w-full bg-violet-500/20" aria-hidden="true" />

        <div className="flex flex-col gap-1">
          {PRESET_ORDER.map((presetId) => {
            const cfg = CAMERA_PRESETS[presetId];
            const active = activePreset === presetId;
            return (
              <button
                key={presetId}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectPreset(presetId)}
                className={`${toolBtnBase} min-h-[36px] w-full px-2 text-[11px] font-semibold whitespace-nowrap ${
                  active
                    ? 'border-amber-400/65 bg-amber-500/20 text-amber-200 shadow-sm'
                    : 'border-violet-500/15 bg-[#13162b]/70 text-[#cbd5e1] hover:border-violet-400/45 hover:text-white'
                }`}
              >
                {cfg.label}
              </button>
            );
          })}
        </div>

        <div className="h-px w-full bg-violet-500/20" aria-hidden="true" />

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={onToggleAutoRotate}
            disabled={reducedMotion}
            aria-pressed={autoRotate && !reducedMotion}
            aria-label={autoRotate ? 'Tạm dừng tự xoay' : 'Bật tự xoay'}
            title={
              reducedMotion
                ? 'Đã tắt theo cài đặt giảm chuyển động'
                : autoRotate
                  ? 'Tạm dừng tự xoay'
                  : 'Bật tự xoay'
            }
            className={`${toolBtnBase} h-9 w-9 ${
              autoRotate && !reducedMotion
                ? 'border-violet-400/60 bg-violet-500/25 text-violet-100'
                : 'border-violet-500/25 bg-[#13162b]/90 text-[#cbd5e1] hover:text-white'
            } disabled:opacity-45`}
          >
            {autoRotate && !reducedMotion ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onResetView}
            aria-label="Đặt lại góc nhìn"
            title="Đặt lại góc nhìn"
            className={`${toolBtnBase} h-9 w-9 border-violet-500/25 bg-[#13162b]/90 text-[#cbd5e1] hover:border-amber-400/55 hover:text-amber-200`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {!isFullscreen && onOpenFullscreen && (
          <button
            type="button"
            onClick={onOpenFullscreen}
            aria-label="Xem toàn màn hình"
            title="Xem toàn màn hình"
            className={`${toolBtnBase} min-h-[38px] w-full gap-1 border-amber-400/45 bg-gradient-to-r from-amber-500/20 to-violet-500/20 px-2 text-[11px] font-semibold text-amber-200 hover:border-amber-300/75 hover:brightness-110`}
          >
            <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Phóng to</span>
          </button>
        )}
      </div>
    );

    if (compactLayout) {
      return (
        <div className="pointer-events-none flex justify-center">
          {horizontalRow}
        </div>
      );
    }

    return (
      <>
        <div
          className={
            isFullscreen
              ? 'pointer-events-none flex justify-center md:hidden'
              : 'pointer-events-none absolute inset-x-2.5 top-14 z-10 flex justify-center md:hidden'
          }
        >
          {horizontalRow}
        </div>
        {desktopVerticalPill}
      </>
    );
  }
);

export const AvatarPreview3D: React.FC<AvatarPreview3DProps> = React.memo(
  ({
    appearance,
    name,
    previewMode,
    onChangePreviewMode,
    onRandomize,
    onAppearanceChange,
    onSelectEmote,
    emoteMusicSnapshot,
    compactLayout = false,
  }) => {
    const { triggerCutIn } = useMysticApp();

    const [uncontrolledMode, setUncontrolledMode] = useState<'human' | 'wolf'>('human');
    const [localAppearanceOverride, setLocalAppearanceOverride] =
      useState<Partial<PlayerAppearance>>({});
    const [activePreset, setActivePreset] = useState<PreviewCameraPresetId>('full');
    const [autoRotate, setAutoRotate] = useState<boolean>(true);
    const [cameraCommand, setCameraCommand] = useState<CameraActionCommand | null>(null);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

    const commandSeqRef = useRef<number>(0);

    const reducedMotion = useReducedMotion();
    const isPageHidden = useDocumentHidden();

    // Merge local lightbox adjustments only when parent did not supply onAppearanceChange
    const effectiveAppearance = useMemo<PlayerAppearance>(
      () =>
        onAppearanceChange
          ? appearance
          : {
              ...appearance,
              ...localAppearanceOverride,
            },
      [appearance, localAppearanceOverride, onAppearanceChange]
    );

    const applyAppearanceUpdate = useCallback(
      (next: PlayerAppearance) => {
        if (onAppearanceChange) {
          onAppearanceChange(next);
        } else {
          setLocalAppearanceOverride({
            auraPose: next.auraPose,
            auraEmote: next.auraEmote,
            characterForm: next.characterForm,
          });
        }
      },
      [onAppearanceChange]
    );

    const activePreviewMode = previewMode ?? uncontrolledMode;

    const handleModeSelect = useCallback(
      (nextMode: 'human' | 'wolf') => {
        if (onChangePreviewMode) {
          onChangePreviewMode(nextMode);
        } else {
          setUncontrolledMode(nextMode);
        }
      },
      [onChangePreviewMode]
    );

    const dispatchCameraCommand = useCallback(
      (payload: Omit<CameraActionCommand, 'id'>) => {
        commandSeqRef.current += 1;
        setCameraCommand({
          ...payload,
          id: commandSeqRef.current,
        });
      },
      []
    );

    const handleSelectPreset = useCallback(
      (preset: PreviewCameraPresetId) => {
        setActivePreset(preset);
        dispatchCameraCommand({ kind: 'preset', preset });
      },
      [dispatchCameraCommand]
    );

    const handleZoomIn = useCallback(() => {
      dispatchCameraCommand({ kind: 'zoom', zoomFactor: 0.78 });
    }, [dispatchCameraCommand]);

    const handleZoomOut = useCallback(() => {
      dispatchCameraCommand({ kind: 'zoom', zoomFactor: 1.28 });
    }, [dispatchCameraCommand]);

    const handleResetView = useCallback(() => {
      setActivePreset('full');
      setAutoRotate(true);
      dispatchCameraCommand({ kind: 'preset', preset: 'full' });
    }, [dispatchCameraCommand]);

    const handleToggleAutoRotate = useCallback(() => {
      setAutoRotate((prev) => !prev);
    }, []);

    useEffect(() => {
      if (!isFullscreen) return;
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          setIsFullscreen(false);
        }
      };
      window.addEventListener('keydown', onKeyDown, true);
      return () => {
        window.removeEventListener('keydown', onKeyDown, true);
      };
    }, [isFullscreen]);

    const displayName = name.trim() || 'Người chơi';
    const isWolfMode = activePreviewMode === 'wolf';

    const characterSkin: CharacterSkinId = effectiveAppearance.characterSkin ?? 'none';
    const auraPose: AuraPoseId = effectiveAppearance.auraPose ?? 'none';
    const auraEmote: AuraEmoteId = effectiveAppearance.auraEmote ?? 'none';
    const currentFormIndex: CharacterFormIndex =
      effectiveAppearance.characterForm === 1 ? 1 : 0;

    const dualFormMeta = useMemo(
      () => (isDualFormSkin(characterSkin) ? DUAL_FORM_SKINS[characterSkin] : null),
      [characterSkin]
    );

    const activeSkinMeta = useMemo(
      () =>
        !isWolfMode && characterSkin !== 'none'
          ? CHARACTER_SKIN_OPTIONS.find((item) => item.value === characterSkin) ?? null
          : null,
      [characterSkin, isWolfMode]
    );

    const activePoseMeta = useMemo(
      () =>
        !isWolfMode && auraPose !== 'none'
          ? AURA_POSE_OPTIONS.find((item) => item.value === auraPose) ?? null
          : null,
      [auraPose, isWolfMode]
    );

    const activeEmoteMeta = useMemo(() => {
      if (isWolfMode || auraEmote === 'none') return null;
      const found = AURA_EMOTE_OPTIONS.find((item) => item.value === auraEmote) ?? null;
      return found && !found.isFormToggle ? found : null;
    }, [auraEmote, isWolfMode]);

    const exclusiveEmotes = useMemo(
      () =>
        AURA_EMOTE_OPTIONS.filter(
          (opt) => opt.characterSkin === characterSkin && !opt.isFormToggle
        ),
      [characterSkin]
    );

    const universalQuickEmotes = useMemo(
      () =>
        AURA_EMOTE_OPTIONS.filter(
          (opt) => !opt.characterSkin && opt.value !== 'none'
        ),
      []
    );

    const activeMusicTrackId =
      emoteMusicSnapshot?.activeTrackId ?? activeEmoteMeta?.trackId ?? null;
    const activeMusicTrack = activeMusicTrackId
      ? EMOTE_MUSIC_TRACKS[activeMusicTrackId]
      : null;

    const activeBadgeLabel = useMemo(() => {
      if (isWolfMode) {
        const wolfId = effectiveAppearance.wolfStyle ?? 'timber';
        return (
          WOLF_STYLE_OPTIONS.find((item) => item.value === wolfId)?.label ?? 'Sói Xám'
        );
      }
      if (activeSkinMeta) {
        if (activeSkinMeta.forms) {
          const formIdx = effectiveAppearance.characterForm === 1 ? 1 : 0;
          return `${activeSkinMeta.label} · ${activeSkinMeta.forms[formIdx].label}`;
        }
        return activeSkinMeta.label;
      }
      const modelId = effectiveAppearance.characterModel ?? 'classic';
      return (
        CHARACTER_MODEL_OPTIONS.find((item) => item.value === modelId)?.label ?? 'Cổ điển'
      );
    }, [
      activeSkinMeta,
      effectiveAppearance.characterForm,
      effectiveAppearance.characterModel,
      effectiveAppearance.wolfStyle,
      isWolfMode,
    ]);

    const handleTriggerLightboxEmote = useCallback(
      (emoteId: AuraEmoteId) => {
        applyAppearanceUpdate({
          ...effectiveAppearance,
          auraEmote: emoteId,
        });
        handleModeSelect('human');
        if (onSelectEmote) {
          onSelectEmote(emoteId);
        } else if (emoteId !== 'none' && CHARACTER_SIGNATURE_META[emoteId]) {
          triggerCutIn(emoteId, displayName);
          void emoteVoiceService.playSignatureEmote(emoteId);
        }
      },
      [
        applyAppearanceUpdate,
        displayName,
        effectiveAppearance,
        handleModeSelect,
        onSelectEmote,
        triggerCutIn,
      ]
    );

    const handleStopLightboxEmote = useCallback(() => {
      emoteVoiceService.stop();
      onSelectEmote?.('none');
      applyAppearanceUpdate({
        ...effectiveAppearance,
        auraEmote: 'none',
      });
    }, [applyAppearanceUpdate, effectiveAppearance, onSelectEmote]);

    const handleToggleDualFormInLightbox = useCallback(() => {
      if (!dualFormMeta) return;
      const nextForm: CharacterFormIndex = currentFormIndex === 0 ? 1 : 0;
      onSelectEmote?.(dualFormMeta.toggleEmote);
      applyAppearanceUpdate({
        ...effectiveAppearance,
        characterForm: nextForm,
        auraEmote: 'none',
      });
      handleModeSelect('human');
    }, [
      applyAppearanceUpdate,
      currentFormIndex,
      dualFormMeta,
      effectiveAppearance,
      handleModeSelect,
      onSelectEmote,
    ]);

    const stageBackdropClass = isWolfMode
      ? 'border-rose-500/45 bg-[radial-gradient(ellipse_at_top,rgba(167,139,250,0.16),transparent_52%),radial-gradient(ellipse_at_bottom,rgba(225,29,72,0.28),transparent_62%),linear-gradient(to_bottom,#160713,#060711)] shadow-[inset_0_0_32px_rgba(225,29,72,0.14)]'
      : 'border-violet-500/30 bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.18),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(245,158,11,0.14),transparent_60%),linear-gradient(to_bottom,#0c0e1d,#060711)] shadow-[inset_0_0_32px_rgba(139,92,246,0.12)]';

    const modeToggleCluster = (
      <div
        role="group"
        aria-label="Chế độ xem trước 3D"
        className="pointer-events-auto inline-flex items-center rounded-full border border-violet-500/30 bg-[#0c0e1d]/85 p-0.5 shadow-lg backdrop-blur-md"
      >
        <button
          type="button"
          onClick={() => handleModeSelect('human')}
          aria-pressed={!isWolfMode}
          className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            !isWolfMode
              ? 'bg-gradient-to-r from-amber-500/25 to-violet-500/25 text-amber-200 ring-1 ring-amber-400/50 shadow-sm shadow-amber-500/20'
              : 'text-[#cbd5e1] hover:text-white'
          }`}
        >
          <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">
            <span className="hidden min-[400px]:inline lg:hidden xl:inline">Dạng </span>
            Người
          </span>
        </button>
        <button
          type="button"
          onClick={() => handleModeSelect('wolf')}
          aria-pressed={isWolfMode}
          className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            isWolfMode
              ? 'bg-rose-500/30 text-rose-100 ring-1 ring-rose-400/60 shadow-sm shadow-rose-600/30'
              : 'text-[#cbd5e1] hover:text-rose-200'
          }`}
        >
          <PawPrint className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">
            <span className="hidden min-[400px]:inline lg:hidden xl:inline">Dạng </span>
            Sói
          </span>
        </button>
      </div>
    );

    const lightboxContent = (
      <AnimatePresence>
        {isFullscreen && (
          <motion.div
            key="avatar-showcase-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label="Trình xem mô hình 3D toàn màn hình"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: reducedMotion ? 0.01 : 0.18 } }}
            transition={{ duration: reducedMotion ? 0.01 : 0.2 }}
            className={`fixed inset-0 z-50 flex flex-col overflow-hidden text-[#f1f5f9] ${
              isWolfMode
                ? 'bg-[radial-gradient(ellipse_at_top,rgba(167,139,250,0.18),transparent_52%),radial-gradient(ellipse_at_bottom,rgba(225,29,72,0.28),transparent_60%),linear-gradient(to_bottom,#130612,#060711)]'
                : 'bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.22),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(245,158,11,0.14),transparent_60%),linear-gradient(to_bottom,#0b0d1b,#060711)]'
            }`}
          >
            {/* Top Bar */}
            <div className="pointer-events-none relative z-20 flex flex-wrap items-center justify-between gap-2 px-3 pt-3 sm:px-6 sm:pt-4">
              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                {modeToggleCluster}

                {dualFormMeta && !isWolfMode && (
                  <button
                    type="button"
                    onClick={handleToggleDualFormInLightbox}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-rose-400/55 bg-rose-950/65 px-3 py-1 text-xs font-semibold text-rose-100 shadow-lg backdrop-blur-md transition hover:border-amber-400/65 hover:text-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <RefreshCw className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                    <span className="truncate max-w-[200px]">
                      {dualFormMeta.forms[currentFormIndex].label}
                    </span>
                  </button>
                )}

                <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-[#0c0e1d]/85 px-3 py-1.5 text-xs backdrop-blur-md">
                  <span className="max-w-[160px] truncate font-semibold text-[#f1f5f9]">
                    {displayName}
                  </span>
                  <span className="h-3 w-px bg-violet-400/25" aria-hidden="true" />
                  <span className="max-w-[210px] truncate font-bold text-amber-300">
                    {activeBadgeLabel}
                  </span>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                {onRandomize && (
                  <button
                    type="button"
                    onClick={onRandomize}
                    aria-label="Ngẫu nhiên ngoại hình"
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-violet-500/35 bg-[#0c0e1d]/85 px-3.5 py-1.5 text-xs font-semibold text-[#f1f5f9] shadow-lg backdrop-blur-md transition hover:border-amber-400/65 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Dices className="h-4 w-4 text-amber-300" aria-hidden="true" />
                    <span className="hidden sm:inline">Ngẫu nhiên</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  aria-label="Đóng xem toàn màn hình (Esc)"
                  title="Đóng (Esc)"
                  className="inline-flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-full border border-rose-400/45 bg-[#0c0e1d]/90 px-3 text-xs font-semibold text-[#f1f5f9] shadow-lg backdrop-blur-md transition hover:border-rose-400 hover:bg-rose-950/60 hover:text-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Đóng</span>
                </button>
              </div>
            </div>

            {/* Mobile Camera Control Bar row */}
            <div className="pointer-events-none relative z-20 mt-2 px-3 md:hidden">
              <CameraControlBar
                activePreset={activePreset}
                autoRotate={autoRotate}
                isFullscreen
                reducedMotion={reducedMotion}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onSelectPreset={handleSelectPreset}
                onToggleAutoRotate={handleToggleAutoRotate}
                onResetView={handleResetView}
              />
            </div>

            {/* Center Full-Viewport 3D Stage */}
            <div className="relative flex-1 min-h-0 w-full">
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full border ${
                  isWolfMode
                    ? 'border-rose-400/20 shadow-[0_0_80px_rgba(225,29,72,0.22)]'
                    : 'border-amber-400/15 shadow-[0_0_80px_rgba(139,92,246,0.22)]'
                }`}
              />

              <Canvas
                frameloop={isPageHidden ? 'never' : 'always'}
                dpr={[1, 1.5]}
                camera={{ fov: 40, position: CAMERA_PRESETS[activePreset].position }}
                shadows
              >
                <PreviewLights isWolfMode={isWolfMode} />
                <PreviewStage
                  appearance={effectiveAppearance}
                  previewMode={activePreviewMode}
                  reducedMotion={reducedMotion}
                />
                <PreviewCameraController
                  command={cameraCommand}
                  initialPreset={activePreset}
                  autoRotate={autoRotate}
                  reducedMotion={reducedMotion}
                />
              </Canvas>

              {/* Desktop Right-Side Camera Bar */}
              <div className="hidden md:block">
                <CameraControlBar
                  activePreset={activePreset}
                  autoRotate={autoRotate}
                  isFullscreen
                  reducedMotion={reducedMotion}
                  onZoomIn={handleZoomIn}
                  onZoomOut={handleZoomOut}
                  onSelectPreset={handleSelectPreset}
                  onToggleAutoRotate={handleToggleAutoRotate}
                  onResetView={handleResetView}
                />
              </div>

              {/* Subtle bottom-right interaction hint */}
              <div className="pointer-events-none absolute bottom-2 right-3 hidden items-center gap-1 rounded-full border border-violet-500/25 bg-[#0c0e1d]/80 px-2.5 py-1 text-[11px] font-medium text-[#cbd5e1] backdrop-blur-sm sm:flex">
                <Rotate3d className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                <span>Kéo xoay · Cuộn zoom · Esc thoát</span>
              </div>
            </div>

            {/* Bottom Quick Aura Pose & Signature Ultimate Strip */}
            <div className="relative z-20 mx-auto w-full max-w-5xl px-3 pb-3 sm:px-6 sm:pb-4">
              <div className="rounded-2xl border border-violet-500/30 bg-[#0c0e1d]/90 p-2.5 sm:p-3 shadow-2xl backdrop-blur-md space-y-2">
                {/* Active Music / Stop Emote Status Row */}
                {activeEmoteMeta && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-gradient-to-r from-violet-950/60 via-[#13162b] to-amber-950/35 px-3 py-1.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <Music className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                      <span className="truncate text-xs font-semibold text-amber-100">
                        {activeEmoteMeta.label}
                        {activeMusicTrack ? ` · ${activeMusicTrack.title}` : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleStopLightboxEmote}
                      className="min-h-[32px] inline-flex items-center gap-1 rounded-lg border border-rose-400/45 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 transition hover:bg-rose-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                      <span>Dừng</span>
                    </button>
                  </div>
                )}

                {/* Aura Pose Row */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] pr-1">
                    Aura Pose:
                  </span>
                  {AURA_POSE_OPTIONS.map((option) => {
                    const active = auraPose === option.value && !isWolfMode;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          applyAppearanceUpdate({
                            ...effectiveAppearance,
                            auraPose: option.value,
                          });
                          handleModeSelect('human');
                        }}
                        className={`min-h-[36px] shrink-0 inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          active
                            ? 'border-amber-400/75 bg-amber-500/20 text-amber-100'
                            : 'border-violet-500/25 bg-[#060711]/75 text-[#cbd5e1] hover:border-violet-400/50 hover:text-white'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: option.accentColor }}
                          aria-hidden="true"
                        />
                        <span className="whitespace-nowrap">{option.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Signature Ultimate & Quick Emotes Row */}
                <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-amber-300 pr-1">
                    Chiêu Cuối &amp; Emote:
                  </span>
                  {exclusiveEmotes.map((option) => {
                    const active = auraEmote === option.value && !isWolfMode;
                    const sigSpec = CHARACTER_SIGNATURE_META[option.value];
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleTriggerLightboxEmote(option.value)}
                        className={`min-h-[38px] shrink-0 inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          active
                            ? 'border-amber-300 bg-gradient-to-r from-amber-500/30 via-rose-500/25 to-violet-500/30 text-white shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                            : 'border-amber-400/50 bg-gradient-to-r from-amber-500/15 to-rose-500/15 text-amber-100 hover:border-amber-300 hover:brightness-110'
                        }`}
                      >
                        {sigSpec ? (
                          <Volume2 className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                        ) : (
                          <Zap className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                        )}
                        <span className="whitespace-nowrap">
                          {sigSpec ? sigSpec.title : option.label}
                        </span>
                      </button>
                    );
                  })}

                  {universalQuickEmotes.map((option) => {
                    const active = auraEmote === option.value && !isWolfMode;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleTriggerLightboxEmote(option.value)}
                        className={`min-h-[36px] shrink-0 inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          active
                            ? 'border-violet-400/80 bg-violet-500/25 text-white'
                            : 'border-violet-500/25 bg-[#060711]/75 text-[#cbd5e1] hover:border-violet-400/50 hover:text-white'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: option.accentColor }}
                          aria-hidden="true"
                        />
                        <span className="whitespace-nowrap">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );

    return (
      <>
        <div
          className={`relative h-full w-full min-h-[224px] overflow-hidden rounded-2xl border transition-colors duration-300 ${stageBackdropClass}`}
        >
          {/* Subtle eclipse halo accent */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full border ${
              isWolfMode
                ? 'border-rose-400/20 shadow-[0_0_40px_rgba(225,29,72,0.2)]'
                : 'border-amber-400/15 shadow-[0_0_40px_rgba(139,92,246,0.2)]'
            }`}
          />

          <Canvas
            frameloop={isPageHidden || isFullscreen ? 'never' : 'always'}
            dpr={[1, 1.5]}
            camera={{ fov: 40, position: CAMERA_PRESETS.full.position }}
            shadows
          >
            <PreviewLights isWolfMode={isWolfMode} />
            <PreviewStage
              appearance={effectiveAppearance}
              previewMode={activePreviewMode}
              reducedMotion={reducedMotion}
            />
            <PreviewCameraController
              command={cameraCommand}
              initialPreset="full"
              autoRotate={autoRotate}
              reducedMotion={reducedMotion}
            />
          </Canvas>

          {/* Top Overlay Controls + Compact Mobile Camera Bar */}
          <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              {modeToggleCluster}

              {onRandomize && (
                <button
                  type="button"
                  onClick={onRandomize}
                  aria-label="Ngẫu nhiên ngoại hình"
                  title="Ngẫu nhiên ngoại hình"
                  className="pointer-events-auto min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1.5 rounded-full border border-violet-500/30 bg-[#0c0e1d]/85 px-3 py-1.5 text-[11px] font-semibold text-[#f1f5f9] shadow-lg backdrop-blur-md transition hover:border-amber-400/60 hover:bg-[#13162b] hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Dices className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                  <span className="hidden sm:inline lg:hidden xl:inline whitespace-nowrap">
                    Ngẫu nhiên
                  </span>
                </button>
              )}
            </div>

            {compactLayout && (
              <CameraControlBar
                activePreset={activePreset}
                autoRotate={autoRotate}
                isFullscreen={false}
                compactLayout
                reducedMotion={reducedMotion}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onSelectPreset={handleSelectPreset}
                onToggleAutoRotate={handleToggleAutoRotate}
                onResetView={handleResetView}
                onOpenFullscreen={() => setIsFullscreen(true)}
              />
            )}
          </div>

          {/* Non-compact Camera Control Bar (responsive mobile row + desktop right-side vertical pill) */}
          {!compactLayout && (
            <CameraControlBar
              activePreset={activePreset}
              autoRotate={autoRotate}
              isFullscreen={false}
              reducedMotion={reducedMotion}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onSelectPreset={handleSelectPreset}
              onToggleAutoRotate={handleToggleAutoRotate}
              onResetView={handleResetView}
              onOpenFullscreen={() => setIsFullscreen(true)}
            />
          )}

          {/* Bottom Overlay: Active Aura Badges + Name + Model/Skin/Wolf Badge & Zoom Hint */}
          <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 flex items-end justify-between gap-2">
            <div className="hidden sm:block sm:w-28 lg:hidden xl:block xl:w-28" aria-hidden="true" />

            <div className="mx-auto flex max-w-full min-w-0 flex-col items-center gap-1">
              {(activePoseMeta || activeEmoteMeta) && (
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {activePoseMeta && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full border bg-[#0c0e1d]/85 px-2 py-0.5 text-[10px] font-semibold text-[#f1f5f9] shadow backdrop-blur-md"
                      style={{ borderColor: `${activePoseMeta.accentColor}70` }}
                    >
                      <Sparkles
                        className="h-2.5 w-2.5 shrink-0"
                        style={{ color: activePoseMeta.accentColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate max-w-[120px]">{activePoseMeta.label}</span>
                    </span>
                  )}
                  {activeEmoteMeta && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full border bg-[#0c0e1d]/85 px-2 py-0.5 text-[10px] font-semibold text-[#f1f5f9] shadow backdrop-blur-md"
                      style={{ borderColor: `${activeEmoteMeta.accentColor}85` }}
                    >
                      <Music
                        className="h-2.5 w-2.5 shrink-0"
                        style={{ color: activeEmoteMeta.accentColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate max-w-[120px]">{activeEmoteMeta.label}</span>
                    </span>
                  )}
                </div>
              )}

              <div className="flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-violet-500/30 bg-[#0c0e1d]/85 px-3 py-1 text-xs shadow-lg backdrop-blur-md">
                <span className="max-w-[115px] truncate font-semibold tracking-wide text-[#f1f5f9] sm:max-w-[155px]">
                  {displayName}
                </span>
                <span className="h-3 w-px shrink-0 bg-violet-400/25" aria-hidden="true" />
                <span
                  className={`shrink-0 truncate max-w-[150px] rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                    isWolfMode
                      ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/45'
                      : activeSkinMeta
                        ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/45'
                        : 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
                  }`}
                >
                  {activeBadgeLabel}
                </span>
              </div>
            </div>

            <div className="hidden shrink-0 items-center gap-1 rounded-full border border-violet-500/25 bg-[#0c0e1d]/75 px-2.5 py-1 text-[10px] font-medium text-[#cbd5e1] backdrop-blur-sm sm:flex lg:hidden xl:flex">
              <Rotate3d className="h-3 w-3 text-violet-300" aria-hidden="true" />
              <span className="whitespace-nowrap">Kéo xoay · Cuộn zoom</span>
            </div>
          </div>
        </div>

        {typeof document !== 'undefined' && document.body
          ? createPortal(lightboxContent, document.body)
          : null}
      </>
    );
  }
);
