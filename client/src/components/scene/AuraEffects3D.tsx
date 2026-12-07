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
import { SignatureSummons3D, type SkillBoneAnchors } from './SignatureSummons3D';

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
  /** Suppresses procedural Boo Tao sphere when VRM renders Blender animated hutao_ghost.glb. */
  hideProceduralBoo?: boolean;
  centerZ?: number;
  bodyOffsetY?: number;
  skillAnchors?: SkillBoneAnchors;
  /** When >4 players trigger skills simultaneously, skip heavy summons on capped remote avatars. */
  simplifySkillVfx?: boolean;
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
  siesta_detective_musket: '#38bdf8',
  // Character-exclusive male aura-farming emotes (8)
  jotaro_star_platinum: '#9333ea',
  gojo_infinite_void: '#a855f7',
  sjw_arise_shadow: '#8b5cf6',
  piccolo_special_beam: '#4ade80',
  uchiha_susanoo: '#ef4444',
  gohan_beast_cannon: '#e2e8f0',
  batman_dark_knight: '#38bdf8',
  aizen_kurohitsugi: '#fbbf24',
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
  jotaro_star_platinum: 126,
  gojo_infinite_void: 134,
  sjw_arise_shadow: 130,
  piccolo_special_beam: 138,
  uchiha_susanoo: 140,
  gohan_beast_cannon: 152,
  batman_dark_knight: 104,
  aizen_kurohitsugi: 120,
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
  hideProceduralBoo = false,
  centerZ = 0,
  bodyOffsetY = 0,
  skillAnchors,
  simplifySkillVfx = false,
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
  const emoteTimeRef = useRef<number>(0);
  const prevAuraEmoteRef = useRef<AuraEmoteId>(auraEmote);

  useEffect(() => {
    if (prevAuraEmoteRef.current !== auraEmote) {
      emoteTimeRef.current = 0;
      prevAuraEmoteRef.current = auraEmote;
    }
  }, [auraEmote]);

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
    auraEmote === 'astolfo_bunny_hop' ||
    auraEmote === 'jotaro_star_platinum' ||
    auraEmote === 'gojo_infinite_void' ||
    auraEmote === 'sjw_arise_shadow' ||
    auraEmote === 'piccolo_special_beam' ||
    auraEmote === 'uchiha_susanoo' ||
    auraEmote === 'gohan_beast_cannon' ||
    auraEmote === 'batman_dark_knight' ||
    auraEmote === 'aizen_kurohitsugi';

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
                          : auraEmote === 'jotaro_star_platinum' ||
                              auraEmote === 'piccolo_special_beam'
                            ? '#fbbf24'
                            : auraEmote === 'gojo_infinite_void' ||
                                auraEmote === 'sjw_arise_shadow'
                              ? '#38bdf8'
                              : auraEmote === 'uchiha_susanoo'
                                ? '#f97316'
                                : auraEmote === 'gohan_beast_cannon'
                                  ? '#a855f7'
                                  : auraEmote === 'batman_dark_knight'
                                    ? '#facc15'
                                    : auraEmote === 'aizen_kurohitsugi'
                                      ? '#7e22ce'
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

  useFrame((state, rawDelta) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const t = state.clock.elapsedTime;
    clockTimeRef.current = t;
    const dt = Math.min(rawDelta, 0.05);
    const motion = reducedMotion ? 0.2 : 1;
    if (auraEmote !== 'none') {
      emoteTimeRef.current += dt * (reducedMotion ? 0.12 : 1);
    }
    const emoteT = emoteTimeRef.current;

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

    // Emote shockwave & stardust (beat-0 synced to emoteTimeRef)
    if (shockwaveRef.current && auraEmote !== 'none') {
      const bpm = EMOTE_BPM_MAP[auraEmote] ?? 120;
      const cycle = ((emoteT * (bpm / 60)) / 2) % 1;
      const s = 0.72 + cycle * (mode === 'wolf_pulse_only' ? 0.75 : 0.92) * motion;
      shockwaveRef.current.scale.set(s, s, 1);
      if (shockwaveMat) {
        shockwaveMat.opacity = (1 - cycle) * (mode === 'wolf_pulse_only' ? 0.45 : 0.72);
      }
    }

    if (shockwaveSecondaryRef.current && auraEmote !== 'none') {
      const bpm = EMOTE_BPM_MAP[auraEmote] ?? 120;
      const cycle = ((emoteT * (bpm / 60)) / 2 + 0.5) % 1;
      const s = 0.68 + cycle * 0.95 * motion;
      shockwaveSecondaryRef.current.scale.set(s, s, 1);
      if (shockwaveSecondaryMat) {
        shockwaveSecondaryMat.opacity = (1 - cycle) * 0.55;
      }
    }

    if (emoteOrbitRef.current && auraEmote !== 'none') {
      const bpm = EMOTE_BPM_MAP[auraEmote] ?? 120;
      const spinSpeed = auraEmote === 'miku_leek_idol' ? 1.85 : 1.05;
      emoteOrbitRef.current.rotation.y = emoteT * spinSpeed * motion + seatPhase;
      emoteOrbitRef.current.position.y =
        bodyOffsetY +
        0.72 +
        Math.sin(emoteT * (bpm / 60) * Math.PI * 0.5) * 0.1 * motion;
    }

    if (
      domainPillarRef.current &&
      (auraEmote === 'megumin_explosion' || auraEmote === 'nezuko_bakketsu_bloom')
    ) {
      const children = domainPillarRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        const phase = (emoteT * 0.65 * motion + i * 0.22 + seatPhase * 0.1) % 1;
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
  const hasPose = auraPose !== 'none';
  const capeCfg = SKIN_CAPE_CONFIG[characterSkin];

  if (!hasSkin && !hasEmote && !hasPose) {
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
            (auraEmote === 'megumin_explosion' ||
              auraEmote === 'nezuko_bakketsu_bloom') && (
              <group ref={domainPillarRef}>
                <mesh
                  position={[0.68, 0.45, 0]}
                  geometry={g.auraPillar}
                  material={
                    auraEmote === 'megumin_explosion'
                      ? m.auraEmberOrb
                      : m.auraNezukoPillar
                  }
                />
                <mesh
                  position={[-0.68, 0.45, 0]}
                  geometry={g.auraPillar}
                  material={
                    auraEmote === 'megumin_explosion'
                      ? m.auraEmberOrb
                      : m.auraNezukoPillar
                  }
                />
                <mesh
                  position={[0, 0.45, -0.68]}
                  geometry={g.auraPillar}
                  material={
                    auraEmote === 'megumin_explosion'
                      ? m.auraEmberOrb
                      : m.auraNezukoPillar
                  }
                />
              </group>
            )}
        </group>
      )}

      {/* v2 Cel-Shaded Anime VFX Layer (slashes, magic circles, Ki ribbons, companions) */}
      {!isGhost && (
        <AnimeVfxLayer
          characterSkin={characterSkin}
          auraPose={auraPose}
          auraEmote={auraEmote}
          reducedMotion={reducedMotion}
          seatPhase={seatPhase}
          centerZ={centerZ}
          bodyOffsetY={bodyOffsetY}
          hideProceduralBoo={hideProceduralBoo}
        />
      )}

      {/* Character-Exclusive 3D Signature Summons & VFX (lazy GLB + procedural across all 23 skins) */}
      {hasEmote && !simplifySkillVfx && (
        <group position={[0, 0, centerZ]}>
          <SignatureSummons3D
            characterSkin={characterSkin}
            auraEmote={auraEmote}
            isGhost={isGhost}
            reducedMotion={reducedMotion}
            skillAnchors={skillAnchors}
          />
        </group>
      )}
    </group>
  );
};

interface AnimeVfxLayerProps {
  characterSkin: CharacterSkinId;
  auraPose: AuraPoseId;
  auraEmote: AuraEmoteId;
  reducedMotion: boolean;
  seatPhase: number;
  centerZ: number;
  bodyOffsetY: number;
  hideProceduralBoo?: boolean;
}

const SLASH_EMOTE_COLORS: Partial<Record<AuraEmoteId, string>> = {
  saber_excalibur_oath: '#fde047',
  raiden_musou_slash: '#c084fc',
  asuna_starburst_flash: '#fb7185',
};

const MAGIC_CIRCLE_COLORS: Partial<Record<AuraEmoteId, string>> = {
  megumin_explosion: '#f97316',
  frieren_zoltraak: '#38bdf8',
  kurumi_zafkiel_time: '#fbbf24',
  makima_bang: '#ef4444',
  siesta_detective_musket: '#38bdf8',
};

const KI_RIBBON_EMOTE_COLORS: Partial<Record<AuraEmoteId, string>> = {
  nezuko_bakketsu_bloom: '#fb7185',
};

const KI_RIBBON_POSE_COLORS: Partial<Record<AuraPoseId, string>> = {};

const _vfxParentQuat = new THREE.Quaternion();
const _vfxBillboardQuat = new THREE.Quaternion();

function createHeartPipGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.042);
  shape.bezierCurveTo(0.045, -0.015, 0.055, 0.032, 0.026, 0.044);
  shape.bezierCurveTo(0.011, 0.05, 0.002, 0.038, 0, 0.028);
  shape.bezierCurveTo(-0.002, 0.038, -0.011, 0.05, -0.026, 0.044);
  shape.bezierCurveTo(-0.055, 0.032, -0.045, -0.015, 0, -0.042);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

const AnimeVfxLayer: React.FC<AnimeVfxLayerProps> = React.memo(
  ({
    characterSkin,
    auraPose,
    auraEmote,
    reducedMotion,
    seatPhase,
    centerZ,
    bodyOffsetY,
    hideProceduralBoo = false,
  }) => {
    const slashColor = SLASH_EMOTE_COLORS[auraEmote] ?? null;
    const magicColor = MAGIC_CIRCLE_COLORS[auraEmote] ?? null;
    const kiColor =
      KI_RIBBON_EMOTE_COLORS[auraEmote] ?? KI_RIBBON_POSE_COLORS[auraPose] ?? null;

    const showPiccoloVfx =
      auraEmote === 'piccolo_flex' ||
      (auraEmote === 'none' && auraPose === 'piccolo_aura');
    const showSwagVfx = auraEmote === 'swag_walk';
    const showHeartburnVfx = auraEmote === 'heartburn_float';
    const showShadowDomainVfx =
      auraEmote === 'monarch_domain' ||
      (auraEmote === 'none' && auraPose === 'monarch_arise');
    const showTsundereVfx = auraEmote === 'tsundere_stomp';

    const showHuTaoBoo =
      !hideProceduralBoo &&
      (characterSkin === 'hu_tao' || auraEmote === 'hu_tao_spirit_march');
    const showGojoOrbs = characterSkin === 'gojo';
    const showBatmanBats = false;
    const showMikuEq =
      characterSkin === 'hatsune_miku' || auraEmote === 'miku_leek_idol';
    const showStarShockwave = auraEmote === 'astolfo_bunny_hop';

    const emoteTimeRef = useRef<number>(0);
    const prevEmoteRef = useRef<AuraEmoteId>(auraEmote);

    useEffect(() => {
      if (prevEmoteRef.current !== auraEmote) {
        emoteTimeRef.current = 0;
        prevEmoteRef.current = auraEmote;
      }
    }, [auraEmote]);

    const slashGroupRef = useRef<THREE.Group>(null);
    const magicOuterRef = useRef<THREE.Mesh>(null);
    const magicInnerRef = useRef<THREE.Mesh>(null);
    const kiGroupRef = useRef<THREE.Group>(null);
    const companionOrbitRef = useRef<THREE.Group>(null);
    const eqRing1Ref = useRef<THREE.Mesh>(null);
    const eqRing2Ref = useRef<THREE.Mesh>(null);
    const starGroupRef = useRef<THREE.Group>(null);
    const stompRingRef = useRef<THREE.Mesh>(null);

    // 5 dedicated procedural VFX suites
    const piccoloWindGroupRef = useRef<THREE.Group>(null);
    const piccoloSparkGroupRef = useRef<THREE.Group>(null);
    const piccoloRing1Ref = useRef<THREE.Mesh>(null);
    const piccoloRing2Ref = useRef<THREE.Mesh>(null);

    const swagEqOuterRef = useRef<THREE.Mesh>(null);
    const swagEqInnerRef = useRef<THREE.Mesh>(null);
    const swagFlareGroupRef = useRef<THREE.Group>(null);

    const heartburnMotesGroupRef = useRef<THREE.Group>(null);
    const heartburnHalo1Ref = useRef<THREE.Mesh>(null);
    const heartburnHalo2Ref = useRef<THREE.Mesh>(null);

    const shadowSpikesGroupRef = useRef<THREE.Group>(null);
    const shadowFloorOuterRef = useRef<THREE.Mesh>(null);
    const shadowFloorInnerRef = useRef<THREE.Mesh>(null);

    const tsunBar1GroupRef = useRef<THREE.Group>(null);
    const tsunStomp1PinkRef = useRef<THREE.Mesh>(null);
    const tsunStomp1WhiteRef = useRef<THREE.Mesh>(null);
    const tsunStomp2PinkRef = useRef<THREE.Mesh>(null);
    const tsunStomp2WhiteRef = useRef<THREE.Mesh>(null);
    const tsunDustGroupRef = useRef<THREE.Group>(null);
    const tsunAngerGroupRef = useRef<THREE.Group>(null);
    const tsunAngerPopRef = useRef<THREE.Group>(null);
    const tsunBar4BurstGroupRef = useRef<THREE.Group>(null);

    // Pre-allocate shared geometries & materials once (zero per-frame allocations)
    const vfx = useMemo(() => {
      const slashGeo = new THREE.RingGeometry(0.56, 0.74, 24, 1, 0, Math.PI * 1.15);
      const magicOuterGeo = new THREE.RingGeometry(0.86, 0.96, 8);
      const magicInnerGeo = new THREE.RingGeometry(0.58, 0.66, 6);
      const kiRibbonGeo = new THREE.BoxGeometry(0.035, 0.62, 0.015);
      const booBodyGeo = new THREE.SphereGeometry(0.11, 14, 12);
      const booTailGeo = new THREE.ConeGeometry(0.08, 0.14, 10);
      const booEyeGeo = new THREE.SphereGeometry(0.018, 8, 8);
      const orbGeo = new THREE.SphereGeometry(0.095, 14, 12);
      const batWingGeo = new THREE.ConeGeometry(0.09, 0.16, 3);
      const eqRingGeo = new THREE.RingGeometry(0.72, 0.78, 32);
      const starGeo = new THREE.OctahedronGeometry(0.065, 0);
      const stompRingGeo = new THREE.RingGeometry(0.42, 0.56, 28);

      // New procedural VFX geometries
      const windStreakGeo = new THREE.CylinderGeometry(0.003, 0.026, 0.86, 4);
      const kiBoltGeo = new THREE.OctahedronGeometry(0.042, 0);
      const pressureRingGeo = new THREE.RingGeometry(0.62, 0.74, 32);
      const pressureInnerGeo = new THREE.RingGeometry(0.42, 0.5, 24);
      const swagRingOuterGeo = new THREE.RingGeometry(0.66, 0.75, 32);
      const swagRingInnerGeo = new THREE.RingGeometry(0.46, 0.53, 32);
      const swagFlareGeo = new THREE.OctahedronGeometry(0.055, 0);
      const moteGeo = new THREE.SphereGeometry(0.026, 8, 8);
      const haloTorusGeo = new THREE.TorusGeometry(0.66, 0.015, 8, 36);
      const haloTorusInnerGeo = new THREE.TorusGeometry(0.52, 0.012, 8, 32);
      const monolithGeo = new THREE.ConeGeometry(0.056, 0.78, 4);
      const abyssalRingGeo = new THREE.RingGeometry(0.76, 0.94, 6);
      const abyssalInnerGeo = new THREE.RingGeometry(0.5, 0.58, 28);
      const heartGeo = createHeartPipGeometry();
      const dustPuffGeo = new THREE.IcosahedronGeometry(0.055, 0);
      const angerArcGeo = new THREE.TorusGeometry(0.056, 0.015, 6, 14, Math.PI * 0.52);
      const angerHaloGeo = new THREE.RingGeometry(0.11, 0.175, 20);
      const stompDustRingGeo = new THREE.RingGeometry(0.44, 0.58, 28);

      const slashMat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const magicMat = new THREE.MeshBasicMaterial({
        color: '#f97316',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const kiMat = new THREE.MeshBasicMaterial({
        color: '#4ade80',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        toneMapped: false,
      });
      const booMat = new THREE.MeshBasicMaterial({
        color: '#fff7ed',
        toneMapped: false,
      });
      const booEyeMat = new THREE.MeshBasicMaterial({
        color: '#1e1b4b',
      });
      const plumPetalMat = new THREE.MeshBasicMaterial({
        color: '#fb7185',
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const gojoRedMat = new THREE.MeshBasicMaterial({
        color: '#ef4444',
        toneMapped: false,
      });
      const gojoBlueMat = new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        toneMapped: false,
      });
      const batMat = new THREE.MeshBasicMaterial({
        color: '#1e1b4b',
        side: THREE.DoubleSide,
      });
      const mikuCyanMat = new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const mikuPinkMat = new THREE.MeshBasicMaterial({
        color: '#f472b6',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const starMat = new THREE.MeshBasicMaterial({
        color: '#f9a8d4',
        toneMapped: false,
      });
      const stompMat = new THREE.MeshBasicMaterial({
        color: '#f472b6',
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });

      // Dedicated VFX materials
      const piccoloWindMat = new THREE.MeshBasicMaterial({
        color: '#d9f99d',
        transparent: true,
        opacity: 0.74,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const piccoloEmeraldMat = new THREE.MeshBasicMaterial({
        color: '#4ade80',
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        toneMapped: false,
      });
      const piccoloGoldMat = new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
      });
      const piccoloRingEmMat = new THREE.MeshBasicMaterial({
        color: '#4ade80',
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const piccoloRingGoldMat = new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });

      const swagOuterMat = new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const swagInnerMat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const swagFlareMat = new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
      });

      const heartburnVioletMat = new THREE.MeshBasicMaterial({
        color: '#c084fc',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        toneMapped: false,
      });
      const heartburnIndigoMat = new THREE.MeshBasicMaterial({
        color: '#818cf8',
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        toneMapped: false,
      });
      const heartburnHaloMat = new THREE.MeshBasicMaterial({
        color: '#a855f7',
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });

      const shadowVioletMat = new THREE.MeshBasicMaterial({
        color: '#7e22ce',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        toneMapped: false,
      });
      const shadowCrimsonMat = new THREE.MeshBasicMaterial({
        color: '#e11d48',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
      });
      const shadowFloorMat = new THREE.MeshBasicMaterial({
        color: '#9333ea',
        transparent: true,
        opacity: 0.76,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const shadowFloorCrimsonMat = new THREE.MeshBasicMaterial({
        color: '#e11d48',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });

      const tsunHeartMat = new THREE.MeshBasicMaterial({
        color: '#f472b6',
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        toneMapped: false,
      });
      const tsunPipMat = new THREE.MeshBasicMaterial({
        color: '#fda4af',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
      });
      const tsunStomp1PinkMat = new THREE.MeshBasicMaterial({
        color: '#f472b6',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const tsunStomp1WhiteMat = new THREE.MeshBasicMaterial({
        color: '#fff1f2',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const tsunStomp2PinkMat = new THREE.MeshBasicMaterial({
        color: '#fb7185',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const tsunStomp2WhiteMat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const tsunDustMat = new THREE.MeshBasicMaterial({
        color: '#fce7f3',
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        toneMapped: false,
      });
      const tsunAngerMat = new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const tsunAngerGlowMat = new THREE.MeshBasicMaterial({
        color: '#fb7185',
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const tsunBurstGoldMat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        toneMapped: false,
      });
      const tsunBurstPinkMat = new THREE.MeshBasicMaterial({
        color: '#f472b6',
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        toneMapped: false,
      });

      return {
        geometries: [
          slashGeo,
          magicOuterGeo,
          magicInnerGeo,
          kiRibbonGeo,
          booBodyGeo,
          booTailGeo,
          booEyeGeo,
          orbGeo,
          batWingGeo,
          eqRingGeo,
          starGeo,
          stompRingGeo,
          windStreakGeo,
          kiBoltGeo,
          pressureRingGeo,
          pressureInnerGeo,
          swagRingOuterGeo,
          swagRingInnerGeo,
          swagFlareGeo,
          moteGeo,
          haloTorusGeo,
          haloTorusInnerGeo,
          monolithGeo,
          abyssalRingGeo,
          abyssalInnerGeo,
          heartGeo,
          dustPuffGeo,
          angerArcGeo,
          angerHaloGeo,
          stompDustRingGeo,
        ],
        materials: [
          slashMat,
          magicMat,
          kiMat,
          booMat,
          booEyeMat,
          plumPetalMat,
          gojoRedMat,
          gojoBlueMat,
          batMat,
          mikuCyanMat,
          mikuPinkMat,
          starMat,
          stompMat,
          piccoloWindMat,
          piccoloEmeraldMat,
          piccoloGoldMat,
          piccoloRingEmMat,
          piccoloRingGoldMat,
          swagOuterMat,
          swagInnerMat,
          swagFlareMat,
          heartburnVioletMat,
          heartburnIndigoMat,
          heartburnHaloMat,
          shadowVioletMat,
          shadowCrimsonMat,
          shadowFloorMat,
          shadowFloorCrimsonMat,
          tsunHeartMat,
          tsunPipMat,
          tsunStomp1PinkMat,
          tsunStomp1WhiteMat,
          tsunStomp2PinkMat,
          tsunStomp2WhiteMat,
          tsunDustMat,
          tsunAngerMat,
          tsunAngerGlowMat,
          tsunBurstGoldMat,
          tsunBurstPinkMat,
        ],
        slashGeo,
        magicOuterGeo,
        magicInnerGeo,
        kiRibbonGeo,
        booBodyGeo,
        booTailGeo,
        booEyeGeo,
        orbGeo,
        batWingGeo,
        eqRingGeo,
        starGeo,
        stompRingGeo,
        windStreakGeo,
        kiBoltGeo,
        pressureRingGeo,
        pressureInnerGeo,
        swagRingOuterGeo,
        swagRingInnerGeo,
        swagFlareGeo,
        moteGeo,
        haloTorusGeo,
        haloTorusInnerGeo,
        monolithGeo,
        abyssalRingGeo,
        abyssalInnerGeo,
        heartGeo,
        dustPuffGeo,
        angerArcGeo,
        angerHaloGeo,
        stompDustRingGeo,
        slashMat,
        magicMat,
        kiMat,
        booMat,
        booEyeMat,
        plumPetalMat,
        gojoRedMat,
        gojoBlueMat,
        batMat,
        mikuCyanMat,
        mikuPinkMat,
        starMat,
        stompMat,
        piccoloWindMat,
        piccoloEmeraldMat,
        piccoloGoldMat,
        piccoloRingEmMat,
        piccoloRingGoldMat,
        swagOuterMat,
        swagInnerMat,
        swagFlareMat,
        heartburnVioletMat,
        heartburnIndigoMat,
        heartburnHaloMat,
        shadowVioletMat,
        shadowCrimsonMat,
        shadowFloorMat,
        shadowFloorCrimsonMat,
        tsunHeartMat,
        tsunPipMat,
        tsunStomp1PinkMat,
        tsunStomp1WhiteMat,
        tsunStomp2PinkMat,
        tsunStomp2WhiteMat,
        tsunDustMat,
        tsunAngerMat,
        tsunAngerGlowMat,
        tsunBurstGoldMat,
        tsunBurstPinkMat,
      };
    }, []);

    useEffect(() => {
      return () => {
        for (const geo of vfx.geometries) geo.dispose();
        for (const mat of vfx.materials) mat.dispose();
      };
    }, [vfx]);

    useEffect(() => {
      if (slashColor) vfx.slashMat.color.set(slashColor);
    }, [slashColor, vfx.slashMat]);

    useEffect(() => {
      if (magicColor) vfx.magicMat.color.set(magicColor);
    }, [magicColor, vfx.magicMat]);

    useEffect(() => {
      if (kiColor) vfx.kiMat.color.set(kiColor);
    }, [kiColor, vfx.kiMat]);

    useFrame((state, rawDelta) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const dt = Math.min(rawDelta, 0.05);
      const m = reducedMotion ? 0.15 : 1;
      const t = state.clock.elapsedTime + seatPhase * 0.7;

      if (auraEmote !== 'none') {
        emoteTimeRef.current += dt * (reducedMotion ? 0.12 : 1);
      }
      const emoteT = emoteTimeRef.current;

      if (slashGroupRef.current) {
        slashGroupRef.current.rotation.y = t * 5.2 * m;
        slashGroupRef.current.rotation.z = Math.sin(t * 3.4 * m) * 0.32;
      }

      if (magicOuterRef.current) {
        magicOuterRef.current.rotation.z = t * 1.15 * m;
      }
      if (magicInnerRef.current) {
        magicInnerRef.current.rotation.z = -t * 1.85 * m;
      }

      if (kiGroupRef.current) {
        const children = kiGroupRef.current.children;
        for (let i = 0; i < children.length; i++) {
          const child = children[i];
          const cycle = (t * 1.65 * m + i * 0.37) % 1;
          child.position.y = 0.25 + cycle * 1.55;
          child.scale.y = 0.6 + Math.sin(cycle * Math.PI) * 0.85;
        }
      }

      if (companionOrbitRef.current) {
        companionOrbitRef.current.rotation.y = t * 1.35 * m;
        companionOrbitRef.current.position.y =
          bodyOffsetY + 1.05 + Math.sin(t * 2.6 * m) * 0.1;
      }

      if (eqRing1Ref.current) {
        const pulse = 1 + Math.abs(Math.sin(t * 4.2 * m)) * 0.22;
        eqRing1Ref.current.scale.set(pulse, pulse, 1);
      }
      if (eqRing2Ref.current) {
        const pulse2 = 1 + Math.abs(Math.cos(t * 4.2 * m)) * 0.28;
        eqRing2Ref.current.scale.set(pulse2, pulse2, 1);
      }

      if (starGroupRef.current) {
        starGroupRef.current.rotation.y = t * 2.2 * m;
      }
      if (stompRingRef.current) {
        const beat = (t * 2.4 * m) % 1;
        const s = 0.65 + beat * 1.35;
        stompRingRef.current.scale.set(s, s, 1);
        vfx.stompMat.opacity = (1 - beat) * 0.78;
      }

      // 1. Piccolo Aura / Power Drop (128 BPM)
      if (showPiccoloVfx) {
        const pTime = auraEmote === 'piccolo_flex' ? emoteT : t;
        const beatCycle = (pTime * (128 / 60)) % 1;
        const beatKick = Math.pow(1 - beatCycle, 2);
        const flexU = auraEmote === 'piccolo_flex' ? (emoteT % 3.75) / 3.75 : 0;
        const dropSurge =
          auraEmote === 'piccolo_flex' && flexU >= 0.37 && flexU <= 0.88
            ? 1 + Math.sin(((flexU - 0.37) / 0.51) * Math.PI) * 0.65
            : 1;

        if (piccoloWindGroupRef.current) {
          piccoloWindGroupRef.current.rotation.y = pTime * 3.8 * dropSurge * (reducedMotion ? 0.2 : 1);
          const children = piccoloWindGroupRef.current.children;
          for (let i = 0; i < children.length; i++) {
            const child = children[i];
            const ang = (i / children.length) * Math.PI * 2;
            const cyc = (pTime * 1.85 + i * 0.23) % 1;
            const rad = (0.58 + (i % 2) * 0.14) * (0.95 + 0.18 * (dropSurge - 1));
            child.position.set(
              Math.cos(ang) * rad,
              0.25 + cyc * 1.45,
              Math.sin(ang) * rad
            );
            child.rotation.set(0.35, -ang, 0.52);
            const lenScale = (0.7 + Math.sin(cyc * Math.PI) * 0.75) * dropSurge;
            child.scale.set(1, lenScale, 1);
          }
          vfx.piccoloWindMat.opacity = Math.min(0.92, (0.48 + 0.28 * beatKick) * dropSurge);
        }

        if (piccoloSparkGroupRef.current) {
          const children = piccoloSparkGroupRef.current.children;
          for (let i = 0; i < children.length; i++) {
            const child = children[i];
            const cyc = (pTime * 1.55 + i * 0.19) % 1;
            const ang = (i / children.length) * Math.PI * 2 + cyc * 1.1;
            const rad = 0.44 + (i % 3) * 0.14;
            child.position.set(
              Math.cos(ang) * rad,
              0.12 + cyc * 1.85,
              Math.sin(ang) * rad
            );
            const s = Math.sin(cyc * Math.PI) * (0.85 + 0.35 * beatKick);
            child.scale.set(0.55 * s, 2.2 * s, 0.55 * s);
          }
          vfx.piccoloEmeraldMat.opacity = 0.6 + 0.34 * beatKick;
          vfx.piccoloGoldMat.opacity = 0.58 + 0.36 * beatKick;
        }

        if (piccoloRing1Ref.current) {
          const s1 = 0.78 + beatCycle * 0.85 * dropSurge;
          piccoloRing1Ref.current.scale.set(s1, s1, 1);
          vfx.piccoloRingEmMat.opacity = (1 - beatCycle) * 0.82;
        }
        if (piccoloRing2Ref.current) {
          const beat2 = (beatCycle + 0.5) % 1;
          const s2 = 0.72 + beat2 * 0.78 * dropSurge;
          piccoloRing2Ref.current.scale.set(s2, s2, 1);
          vfx.piccoloRingGoldMat.opacity = (1 - beat2) * 0.76;
        }
      }

      // 2. Swagness Aura (128 BPM)
      if (showSwagVfx) {
        const beatCycle = (emoteT * (128 / 60)) % 1;
        const kick = Math.pow(1 - beatCycle, 2.1);

        if (swagEqOuterRef.current) {
          const s1 = 0.88 + kick * 0.34;
          swagEqOuterRef.current.scale.set(s1, s1, 1);
          vfx.swagOuterMat.opacity = 0.42 + kick * 0.48;
        }
        if (swagEqInnerRef.current) {
          const halfBeat = ((emoteT * (128 / 60)) * 2) % 1;
          const halfKick = Math.pow(1 - halfBeat, 1.8);
          const s2 = 0.84 + halfKick * 0.32;
          swagEqInnerRef.current.scale.set(s2, s2, 1);
          swagEqInnerRef.current.position.y = 0.09 + halfKick * 0.06;
          vfx.swagInnerMat.opacity = 0.45 + halfKick * 0.48;
        }
        if (swagFlareGroupRef.current) {
          swagFlareGroupRef.current.rotation.y = emoteT * 1.4;
          const flareR = 0.52 + (1 - kick) * 0.36;
          const flareScale = 0.45 + kick * 0.95;
          const children = swagFlareGroupRef.current.children;
          for (let i = 0; i < children.length; i++) {
            const ang = (i / children.length) * Math.PI * 2;
            children[i].position.set(
              Math.cos(ang) * flareR,
              (i % 2 === 0 ? 0.08 : -0.06) + kick * 0.12,
              Math.sin(ang) * flareR
            );
            children[i].scale.set(flareScale, flareScale * 1.35, flareScale);
            children[i].rotation.y = ang + emoteT * 2.4;
          }
          vfx.swagFlareMat.opacity = 0.25 + kick * 0.72;
        }
      }

      // 3. Heartburn Slowed (92 BPM)
      if (showHeartburnVfx) {
        const beatPh = emoteT * (92 / 60) * Math.PI;
        if (heartburnMotesGroupRef.current) {
          const children = heartburnMotesGroupRef.current.children;
          for (let i = 0; i < children.length; i++) {
            const cyc = (emoteT * (92 / 60) * 0.22 + i * 0.13) % 1;
            const ang = (i / children.length) * Math.PI * 2 + cyc * 1.6;
            const rad = 0.48 + (i % 3) * 0.14 + Math.sin(cyc * Math.PI) * 0.08;
            children[i].position.set(
              Math.cos(ang) * rad,
              0.16 + cyc * 1.85,
              Math.sin(ang) * rad
            );
            const s = Math.sin(cyc * Math.PI) * 1.15;
            children[i].scale.set(s, s, s);
          }
          vfx.heartburnVioletMat.opacity = 0.55 + Math.sin(beatPh) * 0.22;
          vfx.heartburnIndigoMat.opacity = 0.55 + Math.cos(beatPh) * 0.22;
        }
        if (heartburnHalo1Ref.current) {
          const b1 = 0.96 + Math.sin(beatPh * 0.5) * 0.08;
          heartburnHalo1Ref.current.scale.set(b1, b1, 1);
          heartburnHalo1Ref.current.rotation.z = emoteT * 0.55;
          heartburnHalo1Ref.current.rotation.x = 1.18 + Math.sin(beatPh * 0.5) * 0.12;
        }
        if (heartburnHalo2Ref.current) {
          const b2 = 0.94 + Math.cos(beatPh * 0.5) * 0.09;
          heartburnHalo2Ref.current.scale.set(b2, b2, 1);
          heartburnHalo2Ref.current.rotation.z = -emoteT * 0.72;
          heartburnHalo2Ref.current.rotation.x = -1.24 + Math.cos(beatPh * 0.5) * 0.12;
        }
        vfx.heartburnHaloMat.opacity = 0.34 + Math.sin(beatPh * 0.5) * 0.14;
      }

      // 4. Shadow Domain (92 BPM)
      if (showShadowDomainVfx) {
        const sTime = auraEmote === 'monarch_domain' ? emoteT : t;
        const beatCycle = (sTime * (92 / 60)) % 1;
        const beatPulse = Math.sin(beatCycle * Math.PI);
        const domainU = auraEmote === 'monarch_domain' ? (emoteT % 5.217) / 5.217 : 0;
        const unleashBoost =
          auraEmote === 'monarch_domain' && domainU >= 0.35 && domainU <= 0.78
            ? 1 + Math.sin(((domainU - 0.35) / 0.43) * Math.PI) * 0.72
            : 1;

        if (shadowSpikesGroupRef.current) {
          const children = shadowSpikesGroupRef.current.children;
          for (let i = 0; i < children.length; i++) {
            const cyc = (sTime * (92 / 60) * 0.42 + i * 0.17) % 1;
            const ang = (i / children.length) * Math.PI * 2;
            const rad = 0.76 + (i % 2) * 0.12;
            const h = Math.max(0.15, Math.sin(cyc * Math.PI) * 1.25 * unleashBoost);
            children[i].position.set(
              Math.cos(ang) * rad,
              0.08 + h * 0.36,
              Math.sin(ang) * rad
            );
            children[i].scale.set(0.95, h, 0.95);
          }
          vfx.shadowVioletMat.opacity = Math.min(0.95, (0.58 + 0.25 * beatPulse) * unleashBoost);
          vfx.shadowCrimsonMat.opacity = Math.min(0.98, (0.62 + 0.3 * beatPulse) * unleashBoost);
        }
        if (shadowFloorOuterRef.current) {
          shadowFloorOuterRef.current.rotation.z = sTime * 0.48;
          const s1 = (0.92 + beatPulse * 0.22) * (0.95 + 0.15 * (unleashBoost - 1));
          shadowFloorOuterRef.current.scale.set(s1, s1, 1);
          vfx.shadowFloorMat.opacity = 0.48 + beatPulse * 0.35;
        }
        if (shadowFloorInnerRef.current) {
          shadowFloorInnerRef.current.rotation.z = -sTime * 0.78;
          const s2 = 0.85 + beatCycle * 0.42 * unleashBoost;
          shadowFloorInnerRef.current.scale.set(s2, s2, 1);
          vfx.shadowFloorCrimsonMat.opacity = (1 - beatCycle) * 0.78;
        }
      }

      // 5. Tsundere Stomp 4-bar 155 BPM (6.20s cycle)
      if (showTsundereVfx) {
        const u = (emoteT % 6.2) / 6.2;

        // Bar 1 (0.00..0.25): Bouncing pink sparkle & heart pips
        if (tsunBar1GroupRef.current) {
          const bar1Active = u < 0.26;
          tsunBar1GroupRef.current.visible = bar1Active;
          if (bar1Active) {
            const b1Fade = u > 0.22 ? (0.26 - u) / 0.04 : 1;
            const beatBounce = Math.abs(Math.sin(u * 4 * Math.PI * 2));
            tsunBar1GroupRef.current.rotation.y = emoteT * 1.9;
            const children = tsunBar1GroupRef.current.children;
            for (let i = 0; i < children.length; i++) {
              const ang = (i / children.length) * Math.PI * 2;
              const rad = 0.56 + (i % 2) * 0.1;
              const hop = Math.abs(Math.sin(u * 4 * Math.PI * 2 + i * 0.8));
              children[i].position.set(
                Math.cos(ang) * rad,
                0.85 + (i % 3) * 0.2 + hop * 0.22,
                Math.sin(ang) * rad
              );
              const sc = (0.78 + hop * 0.45) * b1Fade;
              children[i].scale.set(sc, sc, sc);
              children[i].rotation.y = -ang + emoteT * 2.5;
            }
            vfx.tsunHeartMat.opacity = (0.65 + 0.3 * beatBounce) * b1Fade;
            vfx.tsunPipMat.opacity = (0.65 + 0.3 * beatBounce) * b1Fade;
          }
        }

        // Bar 2 (0.25..0.52): Double pink-white stomp dust shockwaves (R stomp ~0.382, L stomp ~0.455)
        const s1 = u >= 0.375 && u <= 0.495 ? (u - 0.375) / 0.12 : -1;
        if (tsunStomp1PinkRef.current && tsunStomp1WhiteRef.current) {
          const vis1 = s1 >= 0 && s1 <= 1;
          tsunStomp1PinkRef.current.visible = vis1;
          tsunStomp1WhiteRef.current.visible = vis1;
          if (vis1) {
            const ease1 = 1 - Math.pow(1 - s1, 2);
            const rP1 = 0.42 + ease1 * 1.35;
            const rW1 = 0.35 + ease1 * 1.12;
            tsunStomp1PinkRef.current.scale.set(rP1, rP1, 1);
            tsunStomp1WhiteRef.current.scale.set(rW1, rW1, 1);
            vfx.tsunStomp1PinkMat.opacity = (1 - s1) * 0.88;
            vfx.tsunStomp1WhiteMat.opacity = (1 - s1) * 0.9;
          }
        }

        const s2 = u >= 0.45 && u <= 0.56 ? (u - 0.45) / 0.11 : -1;
        if (tsunStomp2PinkRef.current && tsunStomp2WhiteRef.current) {
          const vis2 = s2 >= 0 && s2 <= 1;
          tsunStomp2PinkRef.current.visible = vis2;
          tsunStomp2WhiteRef.current.visible = vis2;
          if (vis2) {
            const ease2 = 1 - Math.pow(1 - s2, 2);
            const rP2 = 0.38 + ease2 * 1.24;
            const rW2 = 0.32 + ease2 * 1.02;
            tsunStomp2PinkRef.current.scale.set(rP2, rP2, 1);
            tsunStomp2WhiteRef.current.scale.set(rW2, rW2, 1);
            vfx.tsunStomp2PinkMat.opacity = (1 - s2) * 0.86;
            vfx.tsunStomp2WhiteMat.opacity = (1 - s2) * 0.88;
          }
        }

        if (tsunDustGroupRef.current) {
          const dustP = s1 >= 0 ? s1 : s2 >= 0 ? s2 : -1;
          tsunDustGroupRef.current.visible = dustP >= 0 && dustP <= 1;
          if (tsunDustGroupRef.current.visible) {
            const ease = 1 - Math.pow(1 - dustP, 2);
            const children = tsunDustGroupRef.current.children;
            for (let i = 0; i < children.length; i++) {
              const ang = (i / children.length) * Math.PI * 2 + 0.3;
              const rad = 0.28 + ease * 0.62;
              children[i].position.set(
                Math.cos(ang) * rad,
                0.06 + Math.sin(dustP * Math.PI) * 0.12,
                Math.sin(ang) * rad
              );
              const ds = (1 - dustP * 0.6) * (0.9 + (i % 2) * 0.25);
              children[i].scale.set(ds * 1.3, ds * 0.65, ds * 1.3);
            }
            vfx.tsunDustMat.opacity = (1 - dustP) * 0.78;
          }
        }

        // Bar 3 (0.50..0.78): Glowing crimson anime 4-curve anger cross-mark ("Hmph!")
        if (tsunAngerGroupRef.current && tsunAngerPopRef.current) {
          const angerActive = u >= 0.5 && u < 0.79;
          tsunAngerGroupRef.current.visible = angerActive;
          if (angerActive) {
            if (tsunAngerGroupRef.current.parent) {
              tsunAngerGroupRef.current.parent.getWorldQuaternion(_vfxParentQuat);
              _vfxBillboardQuat
                .copy(_vfxParentQuat)
                .invert()
                .multiply(state.camera.quaternion);
              tsunAngerGroupRef.current.quaternion.copy(_vfxBillboardQuat);
            }
            const p = (u - 0.5) / 0.29;
            const popIn = p < 0.16 ? Math.sin((p / 0.16) * (Math.PI * 0.65)) * 1.24 : 1;
            const fadeOut = p > 0.85 ? (1 - p) / 0.15 : 1;
            const throb = 1 + 0.16 * Math.abs(Math.sin(p * Math.PI * 4));
            const s = popIn * throb * fadeOut;
            tsunAngerPopRef.current.scale.set(s, s, s);
            vfx.tsunAngerMat.opacity = 0.96 * fadeOut;
            vfx.tsunAngerGlowMat.opacity = (0.38 + 0.22 * (throb - 1) * 5) * fadeOut;
          }
        }

        // Bar 4 (0.83..1.00): Flustered sparkle burst on "CAUGHT LOOKING!" hop
        if (tsunBar4BurstGroupRef.current) {
          const burstActive = u >= 0.83;
          tsunBar4BurstGroupRef.current.visible = burstActive;
          if (burstActive) {
            const bp = (u - 0.83) / 0.17;
            const ease = 1 - Math.pow(1 - bp, 2);
            const children = tsunBar4BurstGroupRef.current.children;
            for (let i = 0; i < children.length; i++) {
              const ang = (i / children.length) * Math.PI * 2;
              const rad = 0.24 + ease * 0.72;
              const py =
                bodyOffsetY + 1.22 + ((i % 2 === 0 ? 1 : -1) * 0.18 + Math.sin(bp * Math.PI) * 0.24);
              children[i].position.set(
                Math.cos(ang) * rad,
                py,
                Math.sin(ang) * rad
              );
              const sc = Math.sin(bp * Math.PI) * (0.95 + (i % 2) * 0.35);
              children[i].scale.set(sc, sc, sc);
              children[i].rotation.set(emoteT * 6, ang, emoteT * 5);
            }
            vfx.tsunBurstGoldMat.opacity = (1 - bp) * 0.95;
            vfx.tsunBurstPinkMat.opacity = (1 - bp) * 0.95;
          }
        }
      }
    });

    return (
      <group position={[0, 0, centerZ]}>
        {/* Glowing Anime Slash Crescent Arcs */}
        {slashColor && (
          <group ref={slashGroupRef} position={[0, bodyOffsetY + 0.95, 0]}>
            <mesh
              rotation={[Math.PI / 2 - 0.35, 0, 0]}
              geometry={vfx.slashGeo}
              material={vfx.slashMat}
            />
            <mesh
              rotation={[Math.PI / 2 + 0.35, 0, Math.PI]}
              geometry={vfx.slashGeo}
              material={vfx.slashMat}
            />
          </group>
        )}

        {/* Rotating Arcane Magic Circles & Runes */}
        {magicColor && (
          <group position={[0, 0.06, 0]}>
            <mesh
              ref={magicOuterRef}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.magicOuterGeo}
              material={vfx.magicMat}
            />
            <mesh
              ref={magicInnerRef}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.008, 0]}
              geometry={vfx.magicInnerGeo}
              material={vfx.magicMat}
            />
          </group>
        )}

        {/* Rising Anime Ki Ribbons (Nezuko Bakketsu) */}
        {kiColor && (
          <group ref={kiGroupRef}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const angle = (i / 6) * Math.PI * 2;
              const r = 0.64;
              return (
                <mesh
                  key={i}
                  position={[Math.cos(angle) * r, 0.6, Math.sin(angle) * r]}
                  geometry={vfx.kiRibbonGeo}
                  material={vfx.kiMat}
                />
              );
            })}
          </group>
        )}

        {/* Piccolo Aura / Power Drop (piccolo_aura, piccolo_flex @ 128 BPM) */}
        {showPiccoloVfx && (
          <group>
            <group ref={piccoloWindGroupRef}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <mesh
                  key={`piccolo-wind-${i}`}
                  geometry={vfx.windStreakGeo}
                  material={vfx.piccoloWindMat}
                />
              ))}
            </group>
            <group ref={piccoloSparkGroupRef}>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <mesh
                  key={`piccolo-spark-${i}`}
                  geometry={vfx.kiBoltGeo}
                  material={i % 2 === 0 ? vfx.piccoloEmeraldMat : vfx.piccoloGoldMat}
                />
              ))}
            </group>
            <mesh
              ref={piccoloRing1Ref}
              position={[0, 0.062, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.pressureRingGeo}
              material={vfx.piccoloRingEmMat}
            />
            <mesh
              ref={piccoloRing2Ref}
              position={[0, 0.078, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.pressureInnerGeo}
              material={vfx.piccoloRingGoldMat}
            />
          </group>
        )}

        {/* Swagness Aura (swag_walk @ 128 BPM) */}
        {showSwagVfx && (
          <group>
            <mesh
              ref={swagEqOuterRef}
              position={[0, 0.068, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.swagRingOuterGeo}
              material={vfx.swagOuterMat}
            />
            <mesh
              ref={swagEqInnerRef}
              position={[0, 0.09, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.swagRingInnerGeo}
              material={vfx.swagInnerMat}
            />
            <group ref={swagFlareGroupRef} position={[0, bodyOffsetY + 0.92, 0]}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <mesh
                  key={`swag-flare-${i}`}
                  geometry={vfx.swagFlareGeo}
                  material={vfx.swagFlareMat}
                />
              ))}
            </group>
          </group>
        )}

        {/* Heartburn Slowed (heartburn_float @ 92 BPM) */}
        {showHeartburnVfx && (
          <group>
            <group ref={heartburnMotesGroupRef}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                <mesh
                  key={`heartburn-mote-${i}`}
                  geometry={i % 2 === 0 ? vfx.moteGeo : vfx.starGeo}
                  scale={i % 2 === 0 ? 1 : 0.45}
                  material={i % 2 === 0 ? vfx.heartburnVioletMat : vfx.heartburnIndigoMat}
                />
              ))}
            </group>
            <group position={[0, bodyOffsetY + 0.96, 0]}>
              <mesh
                ref={heartburnHalo1Ref}
                rotation={[1.18, 0, 0.25]}
                geometry={vfx.haloTorusGeo}
                material={vfx.heartburnHaloMat}
              />
              <mesh
                ref={heartburnHalo2Ref}
                rotation={[-1.24, 0.35, -0.25]}
                geometry={vfx.haloTorusInnerGeo}
                material={vfx.heartburnHaloMat}
              />
            </group>
          </group>
        )}

        {/* Shadow Domain (monarch_domain, monarch_arise @ 92 BPM) */}
        {showShadowDomainVfx && (
          <group>
            <group ref={shadowSpikesGroupRef}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <mesh
                  key={`shadow-spike-${i}`}
                  geometry={vfx.monolithGeo}
                  material={i % 2 === 0 ? vfx.shadowVioletMat : vfx.shadowCrimsonMat}
                />
              ))}
            </group>
            <mesh
              ref={shadowFloorOuterRef}
              position={[0, 0.06, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.abyssalRingGeo}
              material={vfx.shadowFloorMat}
            />
            <mesh
              ref={shadowFloorInnerRef}
              position={[0, 0.072, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.abyssalInnerGeo}
              material={vfx.shadowFloorCrimsonMat}
            />
          </group>
        )}

        {/* Tsundere Stomp 4-Bar 155 BPM (6.20s cycle) Anime Comic VFX */}
        {showTsundereVfx && (
          <group>
            {/* Bar 1: Bouncing pink heart & sparkle pips */}
            <group ref={tsunBar1GroupRef} visible={false}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <mesh
                  key={`tsun-bar1-pip-${i}`}
                  geometry={i % 2 === 0 ? vfx.heartGeo : vfx.starGeo}
                  material={i % 2 === 0 ? vfx.tsunHeartMat : vfx.tsunPipMat}
                />
              ))}
            </group>

            {/* Bar 2: Double pink-white stomp dust shockwaves */}
            <mesh
              ref={tsunStomp1PinkRef}
              visible={false}
              position={[0, 0.062, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.stompDustRingGeo}
              material={vfx.tsunStomp1PinkMat}
            />
            <mesh
              ref={tsunStomp1WhiteRef}
              visible={false}
              position={[0, 0.074, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.stompDustRingGeo}
              material={vfx.tsunStomp1WhiteMat}
            />
            <mesh
              ref={tsunStomp2PinkRef}
              visible={false}
              position={[0, 0.068, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.stompDustRingGeo}
              material={vfx.tsunStomp2PinkMat}
            />
            <mesh
              ref={tsunStomp2WhiteRef}
              visible={false}
              position={[0, 0.08, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.stompDustRingGeo}
              material={vfx.tsunStomp2WhiteMat}
            />
            <group ref={tsunDustGroupRef} visible={false}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <mesh
                  key={`tsun-dust-${i}`}
                  geometry={vfx.dustPuffGeo}
                  material={vfx.tsunDustMat}
                />
              ))}
            </group>

            {/* Bar 3: Glowing crimson anime 4-curve anger cross-mark ("Hmph!") beside head */}
            <group
              ref={tsunAngerGroupRef}
              visible={false}
              position={[0, bodyOffsetY + 1.56, 0]}
            >
              <group ref={tsunAngerPopRef} position={[0.34, 0.12, 0.22]}>
                <mesh geometry={vfx.angerHaloGeo} material={vfx.tsunAngerGlowMat} />
                <mesh
                  position={[0.072, 0.072, 0.01]}
                  rotation={[0, 0, Math.PI]}
                  geometry={vfx.angerArcGeo}
                  material={vfx.tsunAngerMat}
                />
                <mesh
                  position={[-0.072, 0.072, 0.01]}
                  rotation={[0, 0, Math.PI * 1.5]}
                  geometry={vfx.angerArcGeo}
                  material={vfx.tsunAngerMat}
                />
                <mesh
                  position={[-0.072, -0.072, 0.01]}
                  rotation={[0, 0, 0]}
                  geometry={vfx.angerArcGeo}
                  material={vfx.tsunAngerMat}
                />
                <mesh
                  position={[0.072, -0.072, 0.01]}
                  rotation={[0, 0, Math.PI * 0.5]}
                  geometry={vfx.angerArcGeo}
                  material={vfx.tsunAngerMat}
                />
              </group>
            </group>

            {/* Bar 4: Flustered sparkle burst */}
            <group ref={tsunBar4BurstGroupRef} visible={false}>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <mesh
                  key={`tsun-bar4-spark-${i}`}
                  geometry={vfx.starGeo}
                  material={i % 2 === 0 ? vfx.tsunBurstPinkMat : vfx.tsunBurstGoldMat}
                />
              ))}
            </group>
          </group>
        )}

        {/* Signature Orbiting Companions */}
        {(showHuTaoBoo || showGojoOrbs || showBatmanBats) && (
          <group ref={companionOrbitRef} position={[0, bodyOffsetY + 1.05, 0]}>
            {showHuTaoBoo && (
              <group position={[0.66, 0.14, 0.12]}>
                <mesh geometry={vfx.booBodyGeo} material={vfx.booMat} />
                <mesh
                  position={[0, -0.1, -0.05]}
                  rotation={[0.45, 0, 0]}
                  geometry={vfx.booTailGeo}
                  material={vfx.booMat}
                />
                <mesh
                  position={[-0.036, 0.02, 0.095]}
                  geometry={vfx.booEyeGeo}
                  material={vfx.booEyeMat}
                />
                <mesh
                  position={[0.036, 0.02, 0.095]}
                  geometry={vfx.booEyeGeo}
                  material={vfx.booEyeMat}
                />
                <mesh
                  position={[-0.45, 0.22, -0.3]}
                  geometry={vfx.starGeo}
                  scale={0.6}
                  material={vfx.plumPetalMat}
                />
                <mesh
                  position={[-0.2, -0.18, -0.58]}
                  geometry={vfx.starGeo}
                  scale={0.5}
                  material={vfx.plumPetalMat}
                />
              </group>
            )}

            {showGojoOrbs && (
              <>
                <mesh
                  position={[0.62, 0.12, 0]}
                  geometry={vfx.orbGeo}
                  material={vfx.gojoRedMat}
                />
                <mesh
                  position={[-0.62, 0.12, 0]}
                  geometry={vfx.orbGeo}
                  material={vfx.gojoBlueMat}
                />
              </>
            )}

            {showBatmanBats && (
              <>
                <mesh
                  position={[0.64, 0.18, 0.1]}
                  rotation={[0, 0, Math.PI / 2]}
                  geometry={vfx.batWingGeo}
                  material={vfx.batMat}
                />
                <mesh
                  position={[-0.58, 0.34, -0.22]}
                  rotation={[0, 0, -Math.PI / 2]}
                  geometry={vfx.batWingGeo}
                  material={vfx.batMat}
                />
                <mesh
                  position={[0.08, 0.05, -0.64]}
                  rotation={[0, Math.PI / 2, Math.PI / 2]}
                  geometry={vfx.batWingGeo}
                  material={vfx.batMat}
                />
              </>
            )}
          </group>
        )}

        {/* Miku Pulsing Neon Equalizer Rings */}
        {showMikuEq && (
          <group position={[0, 0.07, 0]}>
            <mesh
              ref={eqRing1Ref}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.eqRingGeo}
              material={vfx.mikuCyanMat}
            />
            <mesh
              ref={eqRing2Ref}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.015, 0]}
              scale={0.82}
              geometry={vfx.eqRingGeo}
              material={vfx.mikuPinkMat}
            />
          </group>
        )}

        {/* Astolfo Pastel Star Sparkles + Beat-Synced Shockwave */}
        {showStarShockwave && (
          <group>
            <group ref={starGroupRef} position={[0, bodyOffsetY + 0.85, 0]}>
              <mesh
                position={[0.58, 0.2, 0.12]}
                geometry={vfx.starGeo}
                material={vfx.starMat}
              />
              <mesh
                position={[-0.55, 0.36, -0.16]}
                geometry={vfx.starGeo}
                material={vfx.starMat}
              />
              <mesh
                position={[0.12, -0.05, -0.58]}
                geometry={vfx.starGeo}
                material={vfx.starMat}
              />
            </group>
            <mesh
              ref={stompRingRef}
              position={[0, 0.055, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={vfx.stompRingGeo}
              material={vfx.stompMat}
            />
          </group>
        )}
      </group>
    );
  }
);

export const AuraEffects3D = React.memo(AuraEffects3DInner);
