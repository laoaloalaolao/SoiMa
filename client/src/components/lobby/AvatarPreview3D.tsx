import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Dices, Music, PawPrint, Rotate3d, Sparkles, User } from 'lucide-react';
import * as THREE from 'three';
import type {
  AuraEmoteId,
  AuraPoseId,
  CharacterModelId,
  CharacterSkinId,
  PlayerAppearance,
} from '../../types/game';
import {
  AURA_EMOTE_OPTIONS,
  AURA_POSE_OPTIONS,
  CHARACTER_MODEL_OPTIONS,
  CHARACTER_SKIN_OPTIONS,
  WOLF_STYLE_OPTIONS,
} from '../../config/constants';
import { ModelErrorBoundary } from '../scene/glbModels';
import { ClassicCharacterRig } from '../scene/ClassicCharacterRig';
import { ModelAvatar3D } from '../scene/ModelAvatar3D';
import { WerewolfModel3D } from '../scene/WerewolfModel3D';
import { useDocumentHidden, useReducedMotion, useSceneAssets } from '../scene/sceneAssets';

export interface AvatarPreview3DProps {
  appearance: PlayerAppearance;
  name: string;
  previewMode?: 'human' | 'wolf';
  onChangePreviewMode?: (mode: 'human' | 'wolf') => void;
  onRandomize?: () => void;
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
    const isSlimeForm =
      characterSkin === 'rimuru_tempest' && characterForm === 0;
    const auraPose: AuraPoseId = appearance.auraPose ?? 'none';
    const auraEmote: AuraEmoteId = appearance.auraEmote ?? 'none';
    const isWolfMode = previewMode === 'wolf';
    const showLogSeat =
      !isWolfMode &&
      characterModel === 'classic' &&
      characterSkin === 'none' &&
      auraPose === 'none' &&
      auraEmote === 'none';

    return (
      <group position={[0, -0.9, 0]}>
        {/* Ground shadow disc */}
        <mesh position={[0, 0.004, 0.05]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[1.05, 28]} />
          <meshBasicMaterial
            color={isWolfMode ? '#140309' : '#020617'}
            transparent
            opacity={isWolfMode ? 0.56 : 0.45}
          />
        </mesh>

        {/* Ground prop: wooden log seat for classic rig, stone clearing pad for standing GLB human models, mossy rock pad + sigil for wolf */}
        {isWolfMode ? (
          <>
            <mesh position={[0, -0.045, 0.04]} receiveShadow>
              <cylinderGeometry args={[0.94, 1.08, 0.09, 12]} />
              <meshStandardMaterial color="#27272a" roughness={0.94} flatShading />
            </mesh>
            {/* Subtle mossy rock accents around rim */}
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
            <React.Suspense
              fallback={
                <ClassicCharacterRig
                  appearance={appearance}
                  characterForm={characterForm}
                  reducedMotion={reducedMotion}
                  previewMode
                />
              }
            >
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

export const AvatarPreview3D: React.FC<AvatarPreview3DProps> = React.memo(
  ({ appearance, name, previewMode, onChangePreviewMode, onRandomize }) => {
    const [uncontrolledMode, setUncontrolledMode] = useState<'human' | 'wolf'>('human');
    const activePreviewMode = previewMode ?? uncontrolledMode;

    const handleModeSelect = (nextMode: 'human' | 'wolf') => {
      if (onChangePreviewMode) {
        onChangePreviewMode(nextMode);
      } else {
        setUncontrolledMode(nextMode);
      }
    };

    const displayName = name.trim() || 'Người chơi';
    const reducedMotion = useReducedMotion();
    const isPageHidden = useDocumentHidden();
    const isWolfMode = activePreviewMode === 'wolf';

    const characterSkin: CharacterSkinId = appearance.characterSkin ?? 'none';
    const auraPose: AuraPoseId = appearance.auraPose ?? 'none';
    const auraEmote: AuraEmoteId = appearance.auraEmote ?? 'none';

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

    const activeEmoteMeta = useMemo(
      () => {
        if (isWolfMode || auraEmote === 'none') return null;
        const found = AURA_EMOTE_OPTIONS.find((item) => item.value === auraEmote) ?? null;
        return found && !found.isFormToggle ? found : null;
      },
      [auraEmote, isWolfMode]
    );

    const activeBadgeLabel = useMemo(() => {
      if (isWolfMode) {
        const wolfId = appearance.wolfStyle ?? 'timber';
        return (
          WOLF_STYLE_OPTIONS.find((item) => item.value === wolfId)?.label ?? 'Sói Xám'
        );
      }
      if (activeSkinMeta) {
        if (activeSkinMeta.forms) {
          const formIdx = appearance.characterForm === 1 ? 1 : 0;
          return `${activeSkinMeta.label} · ${activeSkinMeta.forms[formIdx].label}`;
        }
        return activeSkinMeta.label;
      }
      const modelId = appearance.characterModel ?? 'classic';
      return (
        CHARACTER_MODEL_OPTIONS.find((item) => item.value === modelId)?.label ?? 'Cổ điển'
      );
    }, [activeSkinMeta, appearance.characterForm, appearance.characterModel, appearance.wolfStyle, isWolfMode]);

    return (
      <div
        className={`relative h-full w-full min-h-[224px] overflow-hidden rounded-2xl border transition-colors duration-300 ${
          isWolfMode
            ? 'border-rose-500/35 bg-[radial-gradient(ellipse_at_top,rgba(147,197,253,0.14),transparent_52%),radial-gradient(ellipse_at_bottom,rgba(244,63,94,0.28),transparent_62%),linear-gradient(to_bottom,#160812,#07050c)]'
            : 'border-white/15 bg-[radial-gradient(ellipse_at_top,rgba(96,165,250,0.13),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(251,146,60,0.18),transparent_60%),linear-gradient(to_bottom,#0f172a,#060913)]'
        }`}
      >
        <Canvas
          frameloop={isPageHidden ? 'never' : 'always'}
          dpr={[1, 1.5]}
          camera={{ fov: 40, position: [0, 1.75, 4.1] }}
          shadows
        >
          {isWolfMode ? (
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
          ) : (
            <>
              {/* 3-Point Anime Studio Lighting (Key + Cool Fill + Back Rim) */}
              <ambientLight intensity={0.62} color="#e2e8f0" />
              <hemisphereLight args={['#dbeafe', '#291c12', 0.48]} />
              {/* Warm Key Light */}
              <directionalLight
                position={[2.2, 3.8, 3.2]}
                intensity={1.35}
                color="#fff1e6"
                castShadow
                shadow-mapSize-width={512}
                shadow-mapSize-height={512}
              />
              {/* Soft Front-Left Fill */}
              <pointLight
                position={[-2.2, 1.5, 2.4]}
                intensity={1.85}
                distance={9}
                decay={1.5}
                color="#bae6fd"
              />
              {/* Bright Back-Rim to separate dark hair & black outfits */}
              <directionalLight
                position={[-2.4, 3.0, -3.2]}
                intensity={1.85}
                color="#e0f2fe"
              />
              {/* Warm Lower Accent Rim */}
              <directionalLight
                position={[2.2, 1.2, -2.6]}
                intensity={0.75}
                color="#fde68a"
              />
            </>
          )}

          <PreviewStage
            appearance={appearance}
            previewMode={activePreviewMode}
            reducedMotion={reducedMotion}
          />

          <OrbitControls
            enablePan={false}
            enableZoom={false}
            enableDamping
            dampingFactor={0.08}
            minPolarAngle={Math.PI / 3.4}
            maxPolarAngle={Math.PI / 2.02}
            autoRotate={!reducedMotion}
            autoRotateSpeed={1.6}
            target={[0, 0.2, 0]}
          />
        </Canvas>

        {/* Top Overlay Controls: Segmented Mode Toggle (Left) + Randomize Button (Right) */}
        <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Chế độ xem trước 3D"
            className="pointer-events-auto inline-flex items-center rounded-full border border-white/15 bg-slate-950/75 p-0.5 shadow-lg backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => handleModeSelect('human')}
              aria-pressed={!isWolfMode}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                !isWolfMode
                  ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50 shadow-sm shadow-amber-500/20'
                  : 'text-slate-300 hover:text-white'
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
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isWolfMode
                  ? 'bg-rose-500/30 text-rose-100 ring-1 ring-rose-400/60 shadow-sm shadow-rose-600/30'
                  : 'text-slate-300 hover:text-rose-200'
              }`}
            >
              <PawPrint className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">
                <span className="hidden min-[400px]:inline lg:hidden xl:inline">Dạng </span>
                Sói
              </span>
            </button>
          </div>

          {onRandomize && (
            <button
              type="button"
              onClick={onRandomize}
              aria-label="Ngẫu nhiên ngoại hình"
              title="Ngẫu nhiên ngoại hình"
              className="pointer-events-auto min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-slate-950/75 px-3 py-1.5 text-[11px] font-semibold text-slate-100 shadow-lg backdrop-blur-md transition hover:border-amber-400/50 hover:bg-slate-900/90 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Dices className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              <span className="hidden sm:inline lg:hidden xl:inline whitespace-nowrap">
                Ngẫu nhiên
              </span>
            </button>
          )}
        </div>

        {/* Bottom Overlay: Active Aura Badges + Name + Model/Skin/Wolf Badge (Center) & 360 Hint */}
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 flex items-end justify-between gap-2">
          <div className="hidden sm:block sm:w-28 lg:hidden xl:block xl:w-28" aria-hidden="true" />

          <div className="mx-auto flex max-w-full min-w-0 flex-col items-center gap-1">
            {(activePoseMeta || activeEmoteMeta) && (
              <div className="flex flex-wrap items-center justify-center gap-1">
                {activePoseMeta && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border bg-slate-950/80 px-2 py-0.5 text-[10px] font-semibold text-slate-100 shadow backdrop-blur-md"
                    style={{ borderColor: `${activePoseMeta.accentColor}66` }}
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
                    className="inline-flex items-center gap-1 rounded-full border bg-slate-950/80 px-2 py-0.5 text-[10px] font-semibold text-slate-100 shadow backdrop-blur-md"
                    style={{ borderColor: `${activeEmoteMeta.accentColor}80` }}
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

            <div className="flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/75 px-3 py-1 text-xs shadow-lg backdrop-blur-md">
              <span className="max-w-[115px] truncate font-semibold tracking-wide text-slate-100 sm:max-w-[155px]">
                {displayName}
              </span>
              <span className="h-3 w-px shrink-0 bg-white/20" aria-hidden="true" />
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                  isWolfMode
                    ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/40'
                    : activeSkinMeta
                      ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                      : 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/35'
                }`}
              >
                {activeBadgeLabel}
              </span>
            </div>
          </div>

          <div className="hidden shrink-0 items-center gap-1 rounded-full border border-white/10 bg-slate-950/65 px-2 py-1 text-[10px] font-medium text-slate-300 backdrop-blur-sm sm:flex lg:hidden xl:flex">
            <Rotate3d className="h-3 w-3 text-slate-400" aria-hidden="true" />
            <span className="whitespace-nowrap">Kéo để xoay 360°</span>
          </div>
        </div>
      </div>
    );
  }
);
