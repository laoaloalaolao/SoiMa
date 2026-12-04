import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  CharacterSkinId,
} from '../../types/game';
import { useSceneAssets } from './sceneAssets';
import { useKurumiAssets } from './kurumiAssets';
import { useChibiAnimeAssets } from './chibiAnimeAssets';
import { useChibiFemaleAssets } from './chibiFemaleRosterAssets';

export interface AuraEffects3DProps {
  characterSkin?: CharacterSkinId;
  characterForm?: CharacterFormIndex;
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
  tsundere_stomp: '#f472b6',
  // Dual-form toggle emotes (3)
  kurumi_form_shift: '#dc2626',
  rimuru_form_shift: '#38bdf8',
  nezuko_form_shift: '#f43f5e',
  // Character-exclusive emotes (14)
  kurumi_zafkiel_time: '#fbbf24',
  rimuru_predator_bounce: '#38bdf8',
  nezuko_bakketsu_bloom: '#fb7185',
  rem_oni_flail: '#60a5fa',
  zero_two_darling_dance: '#f43f5e',
  miku_leek_idol: '#22d3ee',
  megumin_explosion: '#f97316',
  saber_excalibur_oath: '#fbbf24',
  makima_bang: '#ef4444',
  raiden_musou_slash: '#a855f7',
  yor_thorn_dance: '#e11d48',
  frieren_zoltraak: '#67e8f9',
  asuna_starburst_flash: '#f87171',
  hu_tao_spirit_march: '#fb923c',
  astolfo_bunny_hop: '#f472b6',
};

const EMOTE_BPM_MAP: Partial<Record<Exclude<AuraEmoteId, 'none'>, number>> = {
  swag_walk: 128,
  piccolo_flex: 128,
  heartburn_float: 92,
  monarch_domain: 92,
  tsundere_stomp: 155,
  kurumi_form_shift: 120,
  rimuru_form_shift: 126,
  nezuko_form_shift: 138,
  kurumi_zafkiel_time: 132,
  rimuru_predator_bounce: 124,
  nezuko_bakketsu_bloom: 136,
  rem_oni_flail: 118,
  zero_two_darling_dance: 128,
  miku_leek_idol: 160,
  megumin_explosion: 142,
  saber_excalibur_oath: 126,
  makima_bang: 108,
  raiden_musou_slash: 140,
  yor_thorn_dance: 122,
  frieren_zoltraak: 96,
  asuna_starburst_flash: 148,
  hu_tao_spirit_march: 134,
  astolfo_bunny_hop: 150,
};

function getFormShiftFlashColor(skin: CharacterSkinId): string {
  switch (skin) {
    case 'kurumi_tokisaki':
      return '#dc2626';
    case 'rimuru_tempest':
      return '#38bdf8';
    case 'nezuko_kamado':
      return '#f43f5e';
    default:
      return '#fbbf24';
  }
}

const AuraEffects3DInner: React.FC<AuraEffects3DProps> = ({
  characterSkin = 'none',
  characterForm = 0,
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
  const kurumiAssets = useKurumiAssets(characterSkin === 'kurumi_tokisaki');
  const chibiAssets = useChibiAnimeAssets(characterSkin === 'rimuru_tempest');
  const nezukoAssets = useChibiFemaleAssets(
    characterSkin === 'nezuko_kamado' ? 'nezuko_kamado' : 'none',
    characterForm
  );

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
  const formShiftBurstRef = useRef<THREE.Mesh>(null);
  const formShiftRing2Ref = useRef<THREE.Mesh>(null);
  const kurumiClockSigilRef = useRef<THREE.Mesh>(null);
  const kurumiShadowVeilRef = useRef<THREE.Mesh>(null);
  const kurumiPetalsGroupRef = useRef<THREE.Group>(null);
  const rimuruSplashDiscRef = useRef<THREE.Mesh>(null);
  const rimuruMistVeilRef = useRef<THREE.Mesh>(null);
  const rimuruBubblesGroupRef = useRef<THREE.Group>(null);
  const nezukoSigilRef = useRef<THREE.Mesh>(null);
  const nezukoFlameVeilRef = useRef<THREE.Mesh>(null);
  const nezukoEmbersGroupRef = useRef<THREE.Group>(null);

  const prevSkinRef = useRef<CharacterSkinId>(characterSkin);
  const prevFormRef = useRef<CharacterFormIndex>(characterForm);
  const formBurstStartRef = useRef<number | null>(null);
  const clockTimeRef = useRef<number>(0);

  const formBurstColor = getFormShiftFlashColor(characterSkin);

  const formBurstMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: formBurstColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
  }, [formBurstColor]);

  useEffect(() => {
    return () => {
      formBurstMat.dispose();
    };
  }, [formBurstMat]);

  useEffect(() => {
    if (
      prevSkinRef.current === characterSkin &&
      prevFormRef.current !== characterForm &&
      !isGhost
    ) {
      formBurstStartRef.current = clockTimeRef.current;
    }
    prevSkinRef.current = characterSkin;
    prevFormRef.current = characterForm;
  }, [characterSkin, characterForm, isGhost]);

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

  const hasSecondaryRing =
    auraEmote === 'piccolo_flex' ||
    auraEmote === 'monarch_domain' ||
    auraEmote === 'tsundere_stomp' ||
    auraEmote === 'kurumi_zafkiel_time' ||
    auraEmote === 'megumin_explosion' ||
    auraEmote === 'saber_excalibur_oath' ||
    auraEmote === 'raiden_musou_slash' ||
    auraEmote === 'nezuko_bakketsu_bloom' ||
    auraEmote === 'frieren_zoltraak' ||
    auraEmote === 'makima_bang' ||
    auraEmote === 'astolfo_bunny_hop';

  const shockwaveSecondaryMat = useMemo(() => {
    if (!hasSecondaryRing || isGhost) {
      return null;
    }
    const secondaryColor =
      auraEmote === 'piccolo_flex'
        ? '#facc15'
        : auraEmote === 'tsundere_stomp'
          ? '#fda4af'
          : auraEmote === 'kurumi_zafkiel_time'
            ? '#dc2626'
            : auraEmote === 'megumin_explosion'
              ? '#ef4444'
              : auraEmote === 'saber_excalibur_oath'
                ? '#38bdf8'
                : auraEmote === 'raiden_musou_slash'
                  ? '#e879f9'
                  : auraEmote === 'nezuko_bakketsu_bloom'
                    ? '#f43f5e'
                    : auraEmote === 'frieren_zoltraak'
                      ? '#fbbf24'
                      : auraEmote === 'makima_bang'
                        ? '#fbbf24'
                        : auraEmote === 'astolfo_bunny_hop'
                          ? '#fde047'
                          : '#9333ea';
    return new THREE.MeshBasicMaterial({
      color: secondaryColor,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
  }, [auraEmote, hasSecondaryRing, isGhost]);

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
    clockTimeRef.current = t;
    const motion = reducedMotion ? 0.2 : 1;

    // Form-shift expanding burst flash (1.15s Kurumi Zafkiel, 1.1s Rimuru Slime / Nezuko Blood-Flame, 1.0s others)
    const burstDuration =
      characterSkin === 'kurumi_tokisaki'
        ? 1.15
        : characterSkin === 'rimuru_tempest' || characterSkin === 'nezuko_kamado'
          ? 1.1
          : 1.0;
    if (formBurstStartRef.current !== null) {
      const elapsed = t - formBurstStartRef.current;
      if (elapsed >= 0 && elapsed < burstDuration && !isGhost) {
        const progress = elapsed / burstDuration;
        const eased = 1 - Math.pow(1 - progress, 2);
        if (formShiftBurstRef.current) {
          formShiftBurstRef.current.visible = true;
          const s = 0.65 + eased * 1.45;
          formShiftBurstRef.current.scale.set(s, s, 1);
          formShiftBurstRef.current.rotation.z = elapsed * 2.5;
        }
        if (formShiftRing2Ref.current) {
          formShiftRing2Ref.current.visible = true;
          const s2 = 0.45 + eased * 1.15;
          formShiftRing2Ref.current.scale.set(s2, s2, 1);
          formShiftRing2Ref.current.rotation.z = -elapsed * 3.2;
        }
        formBurstMat.opacity = (1 - progress) * 0.88;

        // Kurumi cinematic Zafkiel Clock Sigil + Swirling Shadow Mist + 12 Rose Petals
        if (characterSkin === 'kurumi_tokisaki' && kurumiAssets) {
          if (kurumiClockSigilRef.current) {
            kurumiClockSigilRef.current.visible = true;
            const cs = 0.35 + eased * 1.3;
            kurumiClockSigilRef.current.scale.set(cs, cs, 1);
            kurumiClockSigilRef.current.rotation.z = elapsed * 2.8;
            kurumiAssets.materials.zafkielGroundMat.opacity =
              progress < 0.72 ? 0.92 : ((1 - progress) / 0.28) * 0.92;
          }
          if (kurumiShadowVeilRef.current) {
            kurumiShadowVeilRef.current.visible = progress < 0.92;
            const vs = 0.7 + eased * 0.65;
            kurumiShadowVeilRef.current.scale.set(vs, 0.85 + progress * 0.35, vs);
            kurumiShadowVeilRef.current.position.y = 0.25 + progress * 0.7;
            kurumiShadowVeilRef.current.rotation.y = elapsed * 5.2;
            const mistEnv =
              progress < 0.35
                ? (progress / 0.35) * 0.46
                : Math.max(0, (1 - (progress - 0.35) / 0.57) * 0.46);
            kurumiAssets.materials.shadowMistMat.opacity = mistEnv;
          }
          if (kurumiPetalsGroupRef.current) {
            kurumiPetalsGroupRef.current.visible = true;
            const children = kurumiPetalsGroupRef.current.children;
            for (let i = 0; i < children.length; i++) {
              const child = children[i];
              const baseAngle = (i / children.length) * Math.PI * 2;
              const angle = baseAngle + elapsed * 3.6;
              const rad = 0.38 + eased * 0.62 + (i % 3) * 0.1;
              const py = 0.08 + progress * 1.85 + ((i % 4) * 0.14);
              child.position.set(Math.cos(angle) * rad, py, Math.sin(angle) * rad);
              child.rotation.set(elapsed * 4 + i, angle, elapsed * 3.1 + i * 0.7);
              const ps = (1 - progress * 0.55) * (0.85 + (i % 2) * 0.3);
              child.scale.set(ps, ps, ps);
            }
          }
        }

        // Rimuru 1.1s Cinematic Slime Splash & 12 Floating Blue Bubbles Burst
        if (characterSkin === 'rimuru_tempest' && chibiAssets) {
          if (rimuruSplashDiscRef.current) {
            rimuruSplashDiscRef.current.visible = true;
            const rs = 0.35 + eased * 1.3;
            rimuruSplashDiscRef.current.scale.set(rs, rs, 1);
            rimuruSplashDiscRef.current.rotation.z = -elapsed * 2.2;
            chibiAssets.materials.slimeSplashMat.opacity =
              progress < 0.7 ? 0.9 : ((1 - progress) / 0.3) * 0.9;
          }
          if (rimuruMistVeilRef.current) {
            rimuruMistVeilRef.current.visible = progress < 0.9;
            const ms = 0.68 + eased * 0.58;
            rimuruMistVeilRef.current.scale.set(ms, 0.8 + progress * 0.4, ms);
            rimuruMistVeilRef.current.position.y = 0.2 + progress * 0.65;
            rimuruMistVeilRef.current.rotation.y = -elapsed * 4.2;
            chibiAssets.materials.slimeMistMat.opacity =
              progress < 0.35
                ? (progress / 0.35) * 0.42
                : Math.max(0, (1 - (progress - 0.35) / 0.55) * 0.42);
          }
          if (rimuruBubblesGroupRef.current) {
            rimuruBubblesGroupRef.current.visible = true;
            const children = rimuruBubblesGroupRef.current.children;
            for (let i = 0; i < children.length; i++) {
              const child = children[i];
              const baseAngle = (i / children.length) * Math.PI * 2;
              const angle = baseAngle - elapsed * 3.0;
              const rad = 0.35 + eased * 0.58 + (i % 3) * 0.1;
              const py = 0.08 + progress * 1.8 + (i % 4) * 0.12;
              child.position.set(Math.cos(angle) * rad, py, Math.sin(angle) * rad);
              const bs = (1 - progress * 0.5) * (0.75 + (i % 3) * 0.25);
              child.scale.set(bs, bs, bs);
            }
          }
        }

        // Nezuko 1.1s Cinematic Blood-Flame Explosion (Bakketsu Shift)
        if (characterSkin === 'nezuko_kamado' && nezukoAssets) {
          if (nezukoSigilRef.current) {
            nezukoSigilRef.current.visible = true;
            const ns = 0.35 + eased * 1.32;
            nezukoSigilRef.current.scale.set(ns, ns, 1);
            nezukoSigilRef.current.rotation.z = elapsed * 2.6;
            nezukoAssets.base.nezukoSigilMat.opacity =
              progress < 0.72 ? 0.92 : ((1 - progress) / 0.28) * 0.92;
          }
          if (nezukoFlameVeilRef.current) {
            nezukoFlameVeilRef.current.visible = progress < 0.9;
            const vs = 0.72 + eased * 0.62;
            nezukoFlameVeilRef.current.scale.set(vs, 0.85 + progress * 0.35, vs);
            nezukoFlameVeilRef.current.position.y = 0.22 + progress * 0.68;
            nezukoFlameVeilRef.current.rotation.y = elapsed * 5.0;
            nezukoAssets.base.nezukoFlameVeilMat.opacity =
              progress < 0.35
                ? (progress / 0.35) * 0.45
                : Math.max(0, (1 - (progress - 0.35) / 0.55) * 0.45);
          }
          if (nezukoEmbersGroupRef.current) {
            nezukoEmbersGroupRef.current.visible = true;
            const children = nezukoEmbersGroupRef.current.children;
            for (let i = 0; i < children.length; i++) {
              const child = children[i];
              const baseAngle = (i / children.length) * Math.PI * 2;
              const angle = baseAngle + elapsed * 3.8;
              const rad = 0.36 + eased * 0.64 + (i % 3) * 0.08;
              const py = 0.08 + progress * 1.9 + (i % 4) * 0.12;
              child.position.set(Math.cos(angle) * rad, py, Math.sin(angle) * rad);
              child.rotation.set(elapsed * 4.2 + i, angle, elapsed * 3.0);
              const es = (1 - progress * 0.5) * (0.85 + (i % 2) * 0.3);
              child.scale.set(es, es, es);
            }
          }
        }
      } else {
        formBurstStartRef.current = null;
        if (formShiftBurstRef.current) formShiftBurstRef.current.visible = false;
        if (formShiftRing2Ref.current) formShiftRing2Ref.current.visible = false;
        if (kurumiClockSigilRef.current) kurumiClockSigilRef.current.visible = false;
        if (kurumiShadowVeilRef.current) kurumiShadowVeilRef.current.visible = false;
        if (kurumiPetalsGroupRef.current) kurumiPetalsGroupRef.current.visible = false;
        if (rimuruSplashDiscRef.current) rimuruSplashDiscRef.current.visible = false;
        if (rimuruMistVeilRef.current) rimuruMistVeilRef.current.visible = false;
        if (rimuruBubblesGroupRef.current) rimuruBubblesGroupRef.current.visible = false;
        if (nezukoSigilRef.current) nezukoSigilRef.current.visible = false;
        if (nezukoFlameVeilRef.current) nezukoFlameVeilRef.current.visible = false;
        if (nezukoEmbersGroupRef.current) nezukoEmbersGroupRef.current.visible = false;
        formBurstMat.opacity = 0;
        if (kurumiAssets) {
          kurumiAssets.materials.zafkielGroundMat.opacity = 0;
          kurumiAssets.materials.shadowMistMat.opacity = 0;
        }
        if (chibiAssets) {
          chibiAssets.materials.slimeSplashMat.opacity = 0;
          chibiAssets.materials.slimeMistMat.opacity = 0;
        }
        if (nezukoAssets) {
          nezukoAssets.base.nezukoSigilMat.opacity = 0;
          nezukoAssets.base.nezukoFlameVeilMat.opacity = 0;
        }
      }
    } else {
      if (formShiftBurstRef.current) formShiftBurstRef.current.visible = false;
      if (formShiftRing2Ref.current) formShiftRing2Ref.current.visible = false;
      if (kurumiClockSigilRef.current) kurumiClockSigilRef.current.visible = false;
      if (kurumiShadowVeilRef.current) kurumiShadowVeilRef.current.visible = false;
      if (kurumiPetalsGroupRef.current) kurumiPetalsGroupRef.current.visible = false;
      if (rimuruSplashDiscRef.current) rimuruSplashDiscRef.current.visible = false;
      if (rimuruMistVeilRef.current) rimuruMistVeilRef.current.visible = false;
      if (rimuruBubblesGroupRef.current) rimuruBubblesGroupRef.current.visible = false;
      if (nezukoSigilRef.current) nezukoSigilRef.current.visible = false;
      if (nezukoFlameVeilRef.current) nezukoFlameVeilRef.current.visible = false;
      if (nezukoEmbersGroupRef.current) nezukoEmbersGroupRef.current.visible = false;
    }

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

    // Rising energy pillars for Sung Jin-Woo, Aizen, & Awakened Nezuko Form 1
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
      const bpm = EMOTE_BPM_MAP[auraEmote] ?? 120;
      const cycle = ((t * (bpm / 60)) / 2 + seatPhase * 0.1) % 1;
      const s = 0.72 + cycle * (mode === 'wolf_pulse_only' ? 0.75 : 0.92) * motion;
      shockwaveRef.current.scale.set(s, s, 1);
      if (shockwaveMat) {
        shockwaveMat.opacity = (1 - cycle) * (mode === 'wolf_pulse_only' ? 0.45 : 0.72);
      }
    }

    if (shockwaveSecondaryRef.current && auraEmote !== 'none') {
      const bpm = EMOTE_BPM_MAP[auraEmote] ?? 120;
      const cycle = (((t * (bpm / 60)) / 2 + 0.5 + seatPhase * 0.1) % 1);
      const s = 0.68 + cycle * 0.95 * motion;
      shockwaveSecondaryRef.current.scale.set(s, s, 1);
      if (shockwaveSecondaryMat) {
        shockwaveSecondaryMat.opacity = (1 - cycle) * 0.55;
      }
    }

    if (emoteOrbitRef.current && auraEmote !== 'none') {
      const bpm = EMOTE_BPM_MAP[auraEmote] ?? 120;
      const spinSpeed = auraEmote === 'tsundere_stomp' || auraEmote === 'miku_leek_idol' ? 1.85 : 1.05;
      emoteOrbitRef.current.rotation.y = t * spinSpeed * motion + seatPhase;
      emoteOrbitRef.current.position.y =
        bodyOffsetY +
        (auraEmote === 'tsundere_stomp' ? 0.85 : 0.72) +
        Math.sin(t * (bpm / 60) * Math.PI * 0.5 + seatPhase) * 0.1 * motion;
    }

    if (
      domainPillarRef.current &&
      (auraEmote === 'monarch_domain' ||
        auraEmote === 'megumin_explosion' ||
        auraEmote === 'nezuko_bakketsu_bloom')
    ) {
      const children = domainPillarRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        const phase = (t * 0.65 * motion + i * 0.22 + seatPhase * 0.1) % 1;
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
      case 'kurumi_tokisaki':
        ringMat = m.auraKurumiRing;
        shardMat = characterForm === 0 ? m.kurumiClockGold : m.auraCrimsonShard;
        break;
      case 'rimuru_tempest':
        ringMat = m.auraRimuruRing;
        shardMat = m.auraRimuruOrb;
        break;
      case 'nezuko_kamado':
        ringMat = m.auraNezukoRing;
        pillarMat = m.auraNezukoPillar;
        shardMat = characterForm === 1 ? m.nezukoFlame : m.auraPinkSparkle;
        break;
      case 'rem':
        ringMat = m.auraRemRing;
        shardMat = m.auraRemShard;
        break;
      case 'zero_two':
        ringMat = m.auraZeroTwoRing;
        shardMat = m.auraPinkSparkle;
        break;
      case 'hatsune_miku':
        ringMat = m.auraMikuRing;
        shardMat = m.auraMikuWisp;
        break;
      case 'megumin':
        ringMat = m.auraMeguminRing;
        shardMat = m.auraEmberOrb;
        break;
      case 'saber_artoria':
        ringMat = m.auraSaberRing;
        shardMat = m.kurumiClockGold;
        break;
      case 'makima':
        ringMat = m.auraCrimsonRing;
        shardMat = m.kurumiClockGold;
        break;
      case 'raiden_shogun':
        ringMat = m.auraRaidenRing;
        shardMat = m.auraJotaroShard;
        break;
      case 'yor_forger':
        ringMat = m.auraCrimsonRing;
        shardMat = m.auraCrimsonShard;
        break;
      case 'frieren':
        ringMat = m.auraFrierenRing;
        shardMat = m.auraMoonOrb;
        break;
      case 'asuna_yuuki':
        ringMat = m.auraAsunaRing;
        shardMat = m.auraBeastShard;
        break;
      case 'hu_tao':
        ringMat = m.auraHuTaoRing;
        shardMat = m.auraEmberOrb;
        break;
      case 'astolfo':
        ringMat = m.auraZeroTwoRing;
        shardMat = m.auraPinkSparkle;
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

  const hasOrbitShards =
    characterSkin === 'piccolo' ||
    characterSkin === 'uchiha' ||
    characterSkin === 'gohan' ||
    characterSkin === 'batman' ||
    characterSkin === 'jotaro' ||
    characterSkin === 'kurumi_tokisaki' ||
    characterSkin === 'rimuru_tempest' ||
    characterSkin === 'nezuko_kamado' ||
    characterSkin === 'rem' ||
    characterSkin === 'zero_two' ||
    characterSkin === 'hatsune_miku' ||
    characterSkin === 'megumin' ||
    characterSkin === 'saber_artoria' ||
    characterSkin === 'makima' ||
    characterSkin === 'raiden_shogun' ||
    characterSkin === 'yor_forger' ||
    characterSkin === 'frieren' ||
    characterSkin === 'asuna_yuuki' ||
    characterSkin === 'hu_tao' ||
    characterSkin === 'astolfo';

  const hasRisingPillars =
    !isGhost &&
    (characterSkin === 'sung_jin_woo' ||
      characterSkin === 'aizen' ||
      (characterSkin === 'nezuko_kamado' && characterForm === 1));

  const hasEmoteOrbitWisps =
    auraEmote === 'heartburn_float' ||
    auraEmote === 'tsundere_stomp' ||
    auraEmote === 'kurumi_zafkiel_time' ||
    auraEmote === 'rimuru_predator_bounce' ||
    auraEmote === 'nezuko_bakketsu_bloom' ||
    auraEmote === 'rem_oni_flail' ||
    auraEmote === 'zero_two_darling_dance' ||
    auraEmote === 'miku_leek_idol' ||
    auraEmote === 'megumin_explosion' ||
    auraEmote === 'saber_excalibur_oath' ||
    auraEmote === 'makima_bang' ||
    auraEmote === 'raiden_musou_slash' ||
    auraEmote === 'yor_thorn_dance' ||
    auraEmote === 'frieren_zoltraak' ||
    auraEmote === 'asuna_starburst_flash' ||
    auraEmote === 'hu_tao_spirit_march' ||
    auraEmote === 'astolfo_bunny_hop';

  const emoteOrbitMatPrimary = isGhost
    ? m.ghost
    : auraEmote === 'tsundere_stomp' ||
        auraEmote === 'zero_two_darling_dance' ||
        auraEmote === 'astolfo_bunny_hop'
      ? m.auraPinkSparkle
      : auraEmote === 'kurumi_zafkiel_time' || auraEmote === 'saber_excalibur_oath'
        ? m.kurumiClockGold
        : auraEmote === 'rimuru_predator_bounce'
          ? m.auraRimuruOrb
          : auraEmote === 'nezuko_bakketsu_bloom'
            ? m.nezukoFlame
            : auraEmote === 'rem_oni_flail'
              ? m.auraRemShard
              : auraEmote === 'miku_leek_idol'
                ? m.auraMikuWisp
                : auraEmote === 'megumin_explosion' || auraEmote === 'hu_tao_spirit_march'
                  ? m.auraEmberOrb
                  : auraEmote === 'raiden_musou_slash'
                    ? m.raidenElectro
                    : auraEmote === 'yor_thorn_dance' || auraEmote === 'makima_bang'
                      ? m.auraCrimsonShard
                      : auraEmote === 'asuna_starburst_flash'
                        ? m.auraBeastShard
                        : m.auraMoonOrb;

  const emoteOrbitMatSecondary = isGhost
    ? m.ghost
    : auraEmote === 'tsundere_stomp' || auraEmote === 'megumin_explosion'
      ? m.auraEmberOrb
      : auraEmote === 'kurumi_zafkiel_time'
        ? m.auraCrimsonShard
        : auraEmote === 'saber_excalibur_oath' || auraEmote === 'frieren_zoltraak'
          ? m.auraMoonOrb
          : auraEmote === 'miku_leek_idol'
            ? m.auraPinkSparkle
            : m.auraJotaroShard;

  return (
    <group>
      {/* Form-Shift Transformation Burst Rings (~1.0s expanding flash) */}
      <group position={[0, 0.06, centerZ]}>
        <mesh
          ref={formShiftBurstRef}
          visible={false}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={g.auraShockwaveRing}
          material={formBurstMat}
        />
        <mesh
          ref={formShiftRing2Ref}
          visible={false}
          position={[0, 0.42, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={g.auraSigilHex}
          material={formBurstMat}
        />
        {characterSkin === 'kurumi_tokisaki' && kurumiAssets && (
          <>
            <mesh
              ref={kurumiClockSigilRef}
              visible={false}
              position={[0, 0.02, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={kurumiAssets.geometries.zafkielGroundSigil}
              material={kurumiAssets.materials.zafkielGroundMat}
            />
            <mesh
              ref={kurumiShadowVeilRef}
              visible={false}
              position={[0, 0.65, 0]}
              geometry={kurumiAssets.geometries.shadowMistVeil}
              material={kurumiAssets.materials.shadowMistMat}
            />
            <group ref={kurumiPetalsGroupRef} visible={false}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((idx) => (
                <mesh
                  key={`kurumi-burst-petal-${idx}`}
                  geometry={kurumiAssets.geometries.rosePetalSingle}
                  material={kurumiAssets.materials.rosePetalMat}
                />
              ))}
            </group>
          </>
        )}
        {characterSkin === 'rimuru_tempest' && chibiAssets && (
          <>
            <mesh
              ref={rimuruSplashDiscRef}
              visible={false}
              position={[0, 0.02, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={chibiAssets.geometries.slimeSplashDisc}
              material={chibiAssets.materials.slimeSplashMat}
            />
            <mesh
              ref={rimuruMistVeilRef}
              visible={false}
              position={[0, 0.55, 0]}
              geometry={chibiAssets.geometries.slimeMistVeil}
              material={chibiAssets.materials.slimeMistMat}
            />
            <group ref={rimuruBubblesGroupRef} visible={false}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((idx) => (
                <mesh
                  key={`rimuru-burst-bubble-${idx}`}
                  geometry={chibiAssets.geometries.slimeBubbleGeo}
                  material={chibiAssets.materials.slimeBubbleMat}
                />
              ))}
            </group>
          </>
        )}
        {characterSkin === 'nezuko_kamado' && nezukoAssets && (
          <>
            <mesh
              ref={nezukoSigilRef}
              visible={false}
              position={[0, 0.02, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={nezukoAssets.base.geometries.nezukoBloodSigil}
              material={nezukoAssets.base.nezukoSigilMat}
            />
            <mesh
              ref={nezukoFlameVeilRef}
              visible={false}
              position={[0, 0.58, 0]}
              geometry={nezukoAssets.base.geometries.nezukoFlameVeil}
              material={nezukoAssets.base.nezukoFlameVeilMat}
            />
            <group ref={nezukoEmbersGroupRef} visible={false}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((idx) => (
                <mesh
                  key={`nezuko-burst-ember-${idx}`}
                  geometry={nezukoAssets.base.geometries.nezukoFlameEmber}
                  material={nezukoAssets.base.nezukoFlameEmberMat}
                />
              ))}
            </group>
          </>
        )}
      </group>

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
              characterSkin === 'batman' ||
              characterSkin === 'sung_jin_woo' ||
              characterSkin === 'megumin' ||
              characterSkin === 'makima' ||
              characterSkin === 'kurumi_tokisaki'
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

          {/* Orbiting Shards / Wisps / Orbs for Stylized Skins */}
          {hasOrbitShards && (
            <group ref={orbitGroupRef} position={[0, bodyOffsetY + 0.56, 0]}>
              <mesh
                position={[0.64, 0.08, 0]}
                rotation={[0.2, 0, -0.25]}
                geometry={
                  characterSkin === 'rimuru_tempest' ||
                  characterSkin === 'frieren' ||
                  characterSkin === 'megumin'
                    ? g.auraOrb
                    : characterSkin === 'batman' ||
                        characterSkin === 'hatsune_miku' ||
                        characterSkin === 'hu_tao' ||
                        characterSkin === 'zero_two'
                      ? g.spiritWisp
                      : g.auraShard
                }
                scale={characterSkin === 'rimuru_tempest' ? 0.68 : 1}
                material={shardMat}
              />
              <mesh
                position={[-0.34, 0.34, 0.56]}
                rotation={[-0.25, 0.5, 0.2]}
                geometry={
                  characterSkin === 'rimuru_tempest' ||
                  characterSkin === 'frieren' ||
                  characterSkin === 'megumin'
                    ? g.auraOrb
                    : characterSkin === 'batman' ||
                        characterSkin === 'hatsune_miku' ||
                        characterSkin === 'hu_tao' ||
                        characterSkin === 'zero_two'
                      ? g.spiritWisp
                      : g.auraShard
                }
                scale={characterSkin === 'rimuru_tempest' ? 0.55 : 1}
                material={shardMat}
              />
              <mesh
                position={[-0.34, -0.04, -0.56]}
                rotation={[0.22, -0.4, 0.3]}
                geometry={
                  characterSkin === 'rimuru_tempest' ||
                  characterSkin === 'frieren' ||
                  characterSkin === 'megumin'
                    ? g.auraOrb
                    : characterSkin === 'batman' ||
                        characterSkin === 'hatsune_miku' ||
                        characterSkin === 'hu_tao' ||
                        characterSkin === 'zero_two'
                      ? g.spiritWisp
                      : g.auraShard
                }
                scale={characterSkin === 'rimuru_tempest' ? 0.6 : 1}
                material={shardMat}
              />
              <mesh
                position={[0.28, 0.44, -0.5]}
                rotation={[-0.18, 0.2, -0.22]}
                geometry={
                  characterSkin === 'rimuru_tempest' ||
                  characterSkin === 'frieren' ||
                  characterSkin === 'megumin'
                    ? g.auraOrb
                    : characterSkin === 'batman' ||
                        characterSkin === 'hatsune_miku' ||
                        characterSkin === 'hu_tao' ||
                        characterSkin === 'zero_two'
                      ? g.spiritWisp
                      : g.auraShard
                }
                scale={characterSkin === 'rimuru_tempest' ? 0.52 : 1}
                material={shardMat}
              />
            </group>
          )}

          {/* Ascending Shadow / Reiatsu / Blood-Flame Pillars (suppressed when isGhost) */}
          {hasRisingPillars && (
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

          {hasSecondaryRing && (
            <mesh
              ref={shockwaveSecondaryRef}
              position={[0, 0.056, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={g.auraSigilHex}
              material={isGhost ? m.ghost : shockwaveSecondaryMat ?? ringMat}
            />
          )}

          {hasEmoteOrbitWisps && (
            <group ref={emoteOrbitRef} position={[0, bodyOffsetY + 0.72, 0]}>
              <mesh
                position={[0.56, 0.14, 0.22]}
                geometry={g.spiritWisp}
                material={emoteOrbitMatPrimary}
              />
              <mesh
                position={[-0.54, 0.28, -0.18]}
                geometry={g.spiritWisp}
                material={emoteOrbitMatSecondary}
              />
              <mesh
                position={[0.12, 0.42, -0.56]}
                geometry={g.spiritWisp}
                material={emoteOrbitMatPrimary}
              />
              <mesh
                position={[-0.18, -0.02, 0.58]}
                geometry={g.spiritWisp}
                material={emoteOrbitMatSecondary}
              />
            </group>
          )}

          {!isGhost &&
            (auraEmote === 'monarch_domain' ||
              auraEmote === 'megumin_explosion' ||
              auraEmote === 'nezuko_bakketsu_bloom') && (
              <group ref={domainPillarRef}>
                <mesh
                  position={[0.68, 0.45, 0]}
                  geometry={g.auraPillar}
                  material={
                    auraEmote === 'megumin_explosion'
                      ? m.auraEmberOrb
                      : auraEmote === 'nezuko_bakketsu_bloom'
                        ? m.auraNezukoPillar
                        : m.auraShadowPillar
                  }
                />
                <mesh
                  position={[-0.68, 0.45, 0]}
                  geometry={g.auraPillar}
                  material={
                    auraEmote === 'megumin_explosion'
                      ? m.auraEmberOrb
                      : auraEmote === 'nezuko_bakketsu_bloom'
                        ? m.auraNezukoPillar
                        : m.auraShadowPillar
                  }
                />
                <mesh
                  position={[0, 0.45, -0.68]}
                  geometry={g.auraPillar}
                  material={
                    auraEmote === 'megumin_explosion'
                      ? m.auraEmberOrb
                      : auraEmote === 'nezuko_bakketsu_bloom'
                        ? m.auraNezukoPillar
                        : m.auraShadowPillar
                  }
                />
              </group>
            )}
        </group>
      )}
    </group>
  );
};

export const AuraEffects3D = React.memo(AuraEffects3DInner);
