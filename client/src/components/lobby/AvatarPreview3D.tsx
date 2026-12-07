import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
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
import { useGameApp } from '../../stores/gameAppContext';
import { ESC_PRIORITY, useEscapeHandler } from '../../hooks/useEscapeManager';
import { GameBadge, GameButton } from '../ui';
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
  stageHeightClass?: string;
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
  isMobileTouch?: boolean;
  isMobileLandscape?: boolean;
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
    isMobileTouch = false,
    isMobileLandscape = false,
    reducedMotion,
    onZoomIn,
    onZoomOut,
    onSelectPreset,
    onToggleAutoRotate,
    onResetView,
    onOpenFullscreen,
  }) => {
    const toolBtnBase =
      'inline-flex items-center justify-center rounded-lg border-2 font-bold select-none touch-manipulation transition-transform active:translate-y-[1px] focus-visible:outline-none';

    const showFullscreenBtn = !isFullscreen && Boolean(onOpenFullscreen);

    const mobileTouchDock = (
      <div
        role="toolbar"
        aria-label="Điều khiển góc nhìn 3D"
        className="pointer-events-auto w-full min-w-0 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--paper-cream)] p-1.5 shadow-paper-sm space-y-1.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-1.5"
      >
        {/* Camera Angle Presets (3 comfortable >=42px buttons on 360px) */}
        <div className="grid grid-cols-3 gap-1.5 sm:contents">
          {PRESET_ORDER.map((presetId) => {
            const cfg = CAMERA_PRESETS[presetId];
            const active = activePreset === presetId;
            return (
              <button
                key={presetId}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectPreset(presetId)}
                data-keep-ink={active ? 'true' : undefined}
                className={`${toolBtnBase} min-h-[42px] min-w-0 px-2 sm:px-3 text-xs whitespace-nowrap truncate ${
                  active
                    ? 'border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14] shadow-paper-xs'
                    : 'border-[var(--ink-hairline)] bg-[var(--paper-ivory)] text-[var(--ink-secondary)] hover:border-[var(--border-ink)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {cfg.label}
              </button>
            );
          })}
        </div>

        <span
          className="hidden sm:inline-block mx-0.5 h-6 w-0.5 shrink-0 bg-[var(--ink-hairline)]"
          aria-hidden="true"
        />

        {/* Zoom / AutoRotate / Reset / Lightbox Fullscreen (>=42px touch targets) */}
        <div
          className={`grid gap-1.5 sm:contents ${
            showFullscreenBtn ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Phóng to (Zoom In)"
            title="Phóng to"
            className={`${toolBtnBase} min-h-[42px] min-w-[42px] px-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]`}
          >
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Thu nhỏ (Zoom Out)"
            title="Thu nhỏ"
            className={`${toolBtnBase} min-h-[42px] min-w-[42px] px-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]`}
          >
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </button>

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
            className={`${toolBtnBase} min-h-[42px] min-w-[42px] px-2 ${
              autoRotate && !reducedMotion
                ? 'border-[var(--border-ink)] bg-[var(--jade-paper)] text-[var(--jade-ink)]'
                : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            } disabled:opacity-45`}
          >
            {autoRotate && !reducedMotion ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <RotateCw className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onResetView}
            aria-label="Đặt lại góc nhìn"
            title="Đặt lại góc nhìn"
            className={`${toolBtnBase} min-h-[42px] min-w-[42px] px-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-secondary)] hover:bg-[var(--paper-gold-tint)] hover:text-[var(--ink-primary)]`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>

          {showFullscreenBtn && (
            <button
              type="button"
              onClick={onOpenFullscreen}
              aria-label="Xem toàn màn hình"
              title="Xem toàn màn hình"
              data-keep-ink="true"
              className={`${toolBtnBase} min-h-[42px] min-w-[42px] px-2 border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14] shadow-paper-xs`}
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );

    const desktopVerticalPill = (
      <div
        role="toolbar"
        aria-label="Điều khiển góc nhìn 3D"
        className={`pointer-events-auto absolute right-2.5 top-1/2 z-10 -translate-y-1/2 flex-col gap-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--paper-cream)] p-1.5 shadow-paper-md ${
          isFullscreen && isMobileLandscape ? 'flex' : 'hidden md:flex'
        }`}
      >
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Phóng to (Zoom In)"
            title="Phóng to"
            className={`${toolBtnBase} min-h-[40px] min-w-[40px] border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]`}
          >
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Thu nhỏ (Zoom Out)"
            title="Thu nhỏ"
            className={`${toolBtnBase} min-h-[40px] min-w-[40px] border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]`}
          >
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="h-0.5 w-full bg-[var(--ink-hairline)]" aria-hidden="true" />

        <div className="flex flex-col gap-1.5">
          {PRESET_ORDER.map((presetId) => {
            const cfg = CAMERA_PRESETS[presetId];
            const active = activePreset === presetId;
            return (
              <button
                key={presetId}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectPreset(presetId)}
                data-keep-ink={active ? 'true' : undefined}
                className={`${toolBtnBase} min-h-[40px] w-full px-2.5 text-xs whitespace-nowrap ${
                  active
                    ? 'border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14] shadow-paper-xs'
                    : 'border-[var(--ink-hairline)] bg-[var(--paper-ivory)] text-[var(--ink-secondary)] hover:border-[var(--border-ink)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {cfg.label}
              </button>
            );
          })}
        </div>

        <div className="h-0.5 w-full bg-[var(--ink-hairline)]" aria-hidden="true" />

        <div className="grid grid-cols-2 gap-1.5">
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
            className={`${toolBtnBase} min-h-[40px] min-w-[40px] ${
              autoRotate && !reducedMotion
                ? 'border-[var(--border-ink)] bg-[var(--jade-paper)] text-[var(--jade-ink)]'
                : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            } disabled:opacity-45`}
          >
            {autoRotate && !reducedMotion ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <RotateCw className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onResetView}
            aria-label="Đặt lại góc nhìn"
            title="Đặt lại góc nhìn"
            className={`${toolBtnBase} min-h-[40px] min-w-[40px] border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-secondary)] hover:bg-[var(--paper-gold-tint)] hover:text-[var(--ink-primary)]`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {showFullscreenBtn && (
          <button
            type="button"
            onClick={onOpenFullscreen}
            aria-label="Xem toàn màn hình"
            title="Xem toàn màn hình"
            data-keep-ink="true"
            className={`${toolBtnBase} min-h-[40px] w-full gap-1.5 border-[var(--border-solid-btn)] bg-[var(--gold-main)] px-2.5 text-xs text-[#241C14] shadow-paper-xs`}
          >
            <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Phóng to</span>
          </button>
        )}
      </div>
    );

    if (compactLayout || (!isFullscreen && (isMobileTouch || isMobileLandscape))) {
      return mobileTouchDock;
    }

    if (isFullscreen) {
      if (isMobileLandscape) {
        return desktopVerticalPill;
      }
      return (
        <>
          <div className="md:hidden w-full">{mobileTouchDock}</div>
          {desktopVerticalPill}
        </>
      );
    }

    return desktopVerticalPill;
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
    stageHeightClass,
  }) => {
    const {
      triggerCutIn,
      isMobileTouch,
      isMobileLandscape,
    } = useGameApp() as ReturnType<typeof useGameApp> & {
      isMobileTouch?: boolean;
      isMobileLandscape?: boolean;
    };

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

    useEscapeHandler(isFullscreen, ESC_PRIORITY.MODAL, () => {
      setIsFullscreen(false);
    });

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

    const handleStopLightboxEmote = useCallback(() => {
      emoteVoiceService.stop();
      onSelectEmote?.('none');
      applyAppearanceUpdate({
        ...effectiveAppearance,
        auraEmote: 'none',
      });
    }, [applyAppearanceUpdate, effectiveAppearance, onSelectEmote]);

    const handleTriggerLightboxEmote = useCallback(
      (emoteId: AuraEmoteId) => {
        if (emoteId !== 'none' && effectiveAppearance.auraEmote === emoteId && !isWolfMode) {
          handleStopLightboxEmote();
          return;
        }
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
        handleStopLightboxEmote,
        isWolfMode,
        onSelectEmote,
        triggerCutIn,
      ]
    );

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
      ? 'border-[var(--border-ink)] bg-[radial-gradient(ellipse_at_top,rgba(229,179,58,0.16),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(201,59,43,0.34),transparent_65%),linear-gradient(to_bottom,#2A1714,#140D0B)]'
      : 'border-[var(--border-ink)] bg-[radial-gradient(ellipse_at_top,rgba(247,218,126,0.18),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(212,165,72,0.14),transparent_62%),linear-gradient(to_bottom,#251F18,#14110E)]';

    const modeToggleCluster = (
      <div
        role="group"
        aria-label="Chế độ xem trước 3D"
        className="pointer-events-auto inline-flex items-center gap-0.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--paper-cream)] p-0.5 shadow-paper-sm"
      >
        <button
          type="button"
          onClick={() => handleModeSelect('human')}
          aria-pressed={!isWolfMode}
          data-keep-ink={!isWolfMode ? 'true' : undefined}
          className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1 text-xs font-extrabold touch-manipulation transition-colors ${
            !isWolfMode
              ? 'border-2 border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14] shadow-paper-xs'
              : 'border-2 border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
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
          className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1 text-xs font-extrabold touch-manipulation transition-colors ${
            isWolfMode
              ? 'border-2 border-[var(--border-solid-btn)] bg-[var(--vermilion-fill)] text-white shadow-paper-xs'
              : 'border-2 border-transparent text-[var(--ink-secondary)] hover:text-[var(--vermilion-ink)]'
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

    const resolvedStageHeightClass =
      stageHeightClass ??
      (isMobileLandscape
        ? 'h-[220px]'
        : compactLayout
          ? 'h-[240px] sm:h-[260px]'
          : 'h-[240px] sm:h-[320px]');

    const useExternalMobileDock = Boolean(
      compactLayout || isMobileTouch || isMobileLandscape
    );

    const lightboxContent = isFullscreen ? (
      <div
        key="avatar-showcase-lightbox"
        role="dialog"
        aria-modal="true"
        aria-label="Trình xem mô hình 3D toàn màn hình"
        style={{ height: 'var(--app-height, 100dvh)' }}
        className={`fixed inset-0 z-50 flex h-dvh w-full max-w-[100vw] flex-col overflow-hidden overflow-x-hidden px-safe pt-safe pb-safe text-[var(--text-on-stage)] animate-modal-backdrop-in ${
          isWolfMode
            ? 'bg-[radial-gradient(ellipse_at_top,rgba(229,179,58,0.16),transparent_52%),radial-gradient(ellipse_at_bottom,rgba(201,59,43,0.34),transparent_60%),linear-gradient(to_bottom,#2A1714,#120B09)]'
            : 'bg-[radial-gradient(ellipse_at_top,rgba(247,218,126,0.18),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(212,165,72,0.12),transparent_60%),linear-gradient(to_bottom,#251F18,#120F0C)]'
        }`}
      >
        {/* Top Bar */}
        <div
          className={`pointer-events-none relative z-20 flex flex-wrap items-center justify-between gap-2 min-w-0 shrink-0 ${
            isMobileLandscape ? 'px-0.5 pt-0.5' : 'px-0.5 pt-1 sm:px-4 sm:pt-2'
          }`}
        >
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 min-w-0">
            {modeToggleCluster}

            {dualFormMeta && !isWolfMode && (
              <GameButton
                size="sm"
                variant="vermilion"
                onClick={handleToggleDualFormInLightbox}
                leftIcon={<RefreshCw className="h-3.5 w-3.5 shrink-0" />}
                className="min-h-[42px] px-3"
              >
                <span className="truncate max-w-[150px] sm:max-w-[180px]">
                  {dualFormMeta.forms[currentFormIndex].label}
                </span>
              </GameButton>
            )}

            <div className="hidden md:inline-flex items-center gap-2 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--paper-cream)] px-3 py-1.5 text-xs shadow-paper-sm">
              <span className="max-w-[160px] truncate font-extrabold text-[var(--ink-primary)]">
                {displayName}
              </span>
              <span className="h-3.5 w-0.5 bg-[var(--ink-hairline)]" aria-hidden="true" />
              <span className="max-w-[210px] truncate font-extrabold text-[var(--gold-text)]">
                {activeBadgeLabel}
              </span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            {onRandomize && (
              <GameButton
                size="sm"
                variant="lacquer"
                onClick={onRandomize}
                leftIcon={<Dices className="h-4 w-4 text-[var(--gold-text)]" />}
                aria-label="Ngẫu nhiên ngoại hình"
                className="min-h-[42px] min-w-[42px] px-3"
              >
                <span className="hidden sm:inline">Ngẫu nhiên</span>
              </GameButton>
            )}

            <GameButton
              size="sm"
              variant="vermilion"
              onClick={() => setIsFullscreen(false)}
              leftIcon={<X className="h-4 w-4" />}
              aria-label="Đóng xem toàn màn hình (Esc)"
              title="Đóng (Esc)"
              className="min-h-[42px] min-w-[42px] px-3"
            >
              <span className="hidden sm:inline">Đóng</span>
            </GameButton>
          </div>
        </div>

        {/* Mobile Portrait Camera Control Bar row (in mobile landscape it docks vertically on the right) */}
        {!isMobileLandscape && (
          <div className="pointer-events-none relative z-20 mt-1.5 px-0.5 md:hidden shrink-0">
            <CameraControlBar
              activePreset={activePreset}
              autoRotate={autoRotate}
              isFullscreen
              isMobileTouch={Boolean(isMobileTouch)}
              isMobileLandscape={false}
              reducedMotion={reducedMotion}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onSelectPreset={handleSelectPreset}
              onToggleAutoRotate={handleToggleAutoRotate}
              onResetView={handleResetView}
            />
          </div>
        )}

        {/* Center Full-Viewport 3D Stage */}
        <div
          style={{ touchAction: 'none' }}
          className="relative flex-1 min-h-0 w-full touch-none select-none"
        >
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 sm:h-80 sm:w-80 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
              isWolfMode
                ? 'border-[#C93B2B]/30'
                : 'border-[#E5B33A]/25'
            }`}
          />

          <Canvas
            className="touch-none"
            style={{ touchAction: 'none' }}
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

          {/* Desktop & Mobile-Landscape Right-Side Camera Bar */}
          <div className={isMobileLandscape ? 'block' : 'hidden md:block'}>
            <CameraControlBar
              activePreset={activePreset}
              autoRotate={autoRotate}
              isFullscreen
              isMobileTouch={Boolean(isMobileTouch)}
              isMobileLandscape={Boolean(isMobileLandscape)}
              reducedMotion={reducedMotion}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onSelectPreset={handleSelectPreset}
              onToggleAutoRotate={handleToggleAutoRotate}
              onResetView={handleResetView}
            />
          </div>

          {/* Subtle bottom-right interaction hint */}
          {!isMobileLandscape && (
            <div className="pointer-events-none absolute bottom-2 right-3 hidden items-center gap-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-cream)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-secondary)] shadow-paper-xs sm:flex">
              <Rotate3d className="h-3.5 w-3.5 text-[var(--gold-text)]" aria-hidden="true" />
              <span>Kéo xoay · Chụm/cuộn zoom · Esc thoát</span>
            </div>
          )}
        </div>

        {/* Bottom Quick Aura Pose & Signature Ultimate Strip */}
        <div
          className={`relative z-20 mx-auto w-full max-w-5xl min-w-0 shrink-0 ${
            isMobileLandscape ? 'px-0.5 pb-0.5' : 'px-0.5 pb-1 sm:px-4 sm:pb-2'
          }`}
        >
          <div
            className={`anime-paper-surface rounded-xl border-2 border-[var(--border-ink)] bg-[var(--paper-cream)] shadow-paper-lg ${
              isMobileLandscape
                ? 'max-h-[34dvh] overflow-y-auto custom-scrollbar p-2 space-y-1.5'
                : 'p-2.5 sm:p-3 space-y-2'
            }`}
          >
            {/* Active Music / Stop Emote Status Row */}
            {activeEmoteMeta && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-[var(--border-gold)] bg-[var(--paper-gold-tint)] px-3 py-1.5">
                <div className="flex min-w-0 items-center gap-2">
                  <Music className="h-3.5 w-3.5 shrink-0 text-[var(--gold-text)]" aria-hidden="true" />
                  <span className="truncate text-xs font-extrabold text-[var(--ink-primary)]">
                    {activeEmoteMeta.label}
                    {activeMusicTrack ? ` · ${activeMusicTrack.title}` : ''}
                  </span>
                </div>
                <GameButton
                  size="sm"
                  variant="vermilion"
                  onClick={handleStopLightboxEmote}
                  leftIcon={<Square className="h-3 w-3 fill-current" />}
                  className="min-h-[40px] px-3"
                >
                  Dừng
                </GameButton>
              </div>
            )}

            {/* Aura Pose Row */}
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 custom-scrollbar">
              <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)] pr-0.5">
                Aura Pose:
              </span>
              {AURA_POSE_OPTIONS.map((option) => {
                const active = auraPose === option.value && !isWolfMode;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    data-keep-ink={active ? 'true' : undefined}
                    onClick={() => {
                      applyAppearanceUpdate({
                        ...effectiveAppearance,
                        auraPose: option.value,
                      });
                      handleModeSelect('human');
                    }}
                    className={`min-h-[40px] sm:min-h-[42px] shrink-0 inline-flex items-center gap-1.5 rounded-lg border-2 px-3 py-1 text-xs font-bold touch-manipulation transition-colors ${
                      active
                        ? 'border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14] shadow-paper-xs'
                        : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-[var(--border-ink)] shrink-0"
                      style={{ backgroundColor: option.accentColor }}
                      aria-hidden="true"
                    />
                    <span className="whitespace-nowrap">{option.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Signature Ultimate & Quick Emotes Row */}
            <div className="flex items-center gap-2 overflow-x-auto pt-0.5 custom-scrollbar">
              <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-wider text-[var(--gold-text)] pr-0.5">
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
                    data-keep-ink={active ? 'true' : undefined}
                    onClick={() => handleTriggerLightboxEmote(option.value)}
                    className={`min-h-[40px] sm:min-h-[42px] shrink-0 inline-flex items-center gap-1.5 rounded-lg border-2 px-3 py-1 text-xs font-extrabold touch-manipulation transition-colors ${
                      active
                        ? 'border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14] shadow-paper-xs'
                        : 'border-[var(--border-gold)] bg-[var(--paper-gold-tint)] text-[var(--gold-text)] hover:border-[var(--border-ink)]'
                    }`}
                  >
                    {sigSpec ? (
                      <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                    className={`min-h-[40px] sm:min-h-[42px] shrink-0 inline-flex items-center gap-1.5 rounded-lg border-2 px-3 py-1 text-xs font-bold touch-manipulation transition-colors ${
                      active
                        ? 'border-[var(--border-ink)] bg-[var(--jade-paper)] text-[var(--jade-ink)] shadow-paper-xs'
                        : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-[var(--border-ink)] shrink-0"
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
      </div>
    ) : null;

    return (
      <>
        <div className="flex w-full min-w-0 flex-col gap-2">
          {/* 3D Canvas Stage Box */}
          <div
            className={`relative w-full min-h-[200px] ${resolvedStageHeightClass} overflow-hidden rounded-xl border-2 shadow-paper-md transition-colors duration-300 ${stageBackdropClass}`}
          >
            {/* Subtle brass halo accent */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute left-1/2 top-1/2 h-44 w-44 sm:h-48 sm:w-48 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
                isWolfMode ? 'border-[#C93B2B]/30' : 'border-[#E5B33A]/25'
              }`}
            />

            {!isFullscreen && (
              <div
                style={{ touchAction: 'none' }}
                className="absolute inset-0 touch-none select-none"
              >
                <Canvas
                  className="touch-none"
                  style={{ touchAction: 'none' }}
                  frameloop={isPageHidden ? 'never' : 'always'}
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
              </div>
            )}

            {/* Top Overlay Controls (Mode Switch + Randomize) */}
            <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex items-center justify-between gap-2 min-w-0">
              {modeToggleCluster}

              {onRandomize && (
                <GameButton
                  size="sm"
                  variant="lacquer"
                  onClick={onRandomize}
                  aria-label="Ngẫu nhiên ngoại hình"
                  title="Ngẫu nhiên ngoại hình"
                  className="pointer-events-auto min-h-[40px] min-w-[40px] px-2.5 shrink-0"
                  leftIcon={<Dices className="h-4 w-4 text-[var(--gold-text)]" />}
                >
                  <span className="hidden sm:inline lg:hidden xl:inline whitespace-nowrap">
                    Ngẫu nhiên
                  </span>
                </GameButton>
              )}
            </div>

            {/* Desktop Right-Side Vertical Camera Pill (only on md+ non-compact non-touch/landscape) */}
            {!useExternalMobileDock && (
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

            {/* Bottom Overlay: Active Aura Badges + Name + Model/Skin/Wolf Badge */}
            <div className="pointer-events-none absolute inset-x-2 bottom-2 z-10 flex items-end justify-between gap-2 min-w-0">
              <div className="hidden xl:block xl:w-28" aria-hidden="true" />

              <div className="mx-auto flex max-w-full min-w-0 flex-col items-center gap-1">
                {(activePoseMeta || activeEmoteMeta) && !isMobileLandscape && (
                  <div className="flex flex-wrap items-center justify-center gap-1 max-w-full">
                    {activePoseMeta && (
                      <GameBadge variant="paper" size="xs" icon={<Sparkles className="h-2.5 w-2.5" />}>
                        <span className="truncate max-w-[110px]">{activePoseMeta.label}</span>
                      </GameBadge>
                    )}
                    {activeEmoteMeta && (
                      <GameBadge variant="gold" size="xs" icon={<Music className="h-2.5 w-2.5" />}>
                        <span className="truncate max-w-[110px]">{activeEmoteMeta.label}</span>
                      </GameBadge>
                    )}
                  </div>
                )}

                <div className="flex max-w-full min-w-0 items-center gap-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--paper-cream)]/95 px-2.5 py-1 text-xs shadow-paper-sm">
                  <span className="max-w-[100px] truncate font-extrabold tracking-wide text-[var(--ink-primary)] sm:max-w-[150px]">
                    {displayName}
                  </span>
                  <span className="h-3.5 w-0.5 shrink-0 bg-[var(--ink-hairline)]" aria-hidden="true" />
                  <GameBadge
                    variant={isWolfMode ? 'vermilion' : activeSkinMeta ? 'jade' : 'gold'}
                    size="xs"
                    className="max-w-[135px] sm:max-w-[160px] truncate"
                  >
                    {activeBadgeLabel}
                  </GameBadge>
                </div>
              </div>

              <div className="hidden shrink-0 items-center gap-1 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-cream)] px-2.5 py-1 text-[10px] font-bold text-[var(--ink-secondary)] shadow-paper-xs xl:flex">
                <Rotate3d className="h-3 w-3 text-[var(--gold-text)]" aria-hidden="true" />
                <span className="whitespace-nowrap">Kéo xoay · Cuộn zoom</span>
              </div>
            </div>
          </div>

          {/* Mobile / Touch / Compact Camera Preset & Zoom Dock (below 3D Canvas — zero overlap!) */}
          <div className={useExternalMobileDock ? 'block w-full min-w-0' : 'block md:hidden w-full min-w-0'}>
            <CameraControlBar
              activePreset={activePreset}
              autoRotate={autoRotate}
              isFullscreen={false}
              compactLayout
              isMobileTouch={Boolean(isMobileTouch)}
              isMobileLandscape={Boolean(isMobileLandscape)}
              reducedMotion={reducedMotion}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onSelectPreset={handleSelectPreset}
              onToggleAutoRotate={handleToggleAutoRotate}
              onResetView={handleResetView}
              onOpenFullscreen={() => setIsFullscreen(true)}
            />
          </div>
        </div>

        {typeof document !== 'undefined' && document.body
          ? createPortal(lightboxContent, document.body)
          : null}
      </>
    );
  }
);
