import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  AccessoryStyle,
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  CharacterSkinId,
  HatStyle,
  PlayerAppearance,
} from '../../../types/game';
import {
  useSceneAssets,
  useSharedColorMaterial,
} from '../sceneAssets';
import { AuraEffects3D } from '../AuraEffects3D';
import { HatMesh, AccessoryMesh } from '../ClassicCharacterRig';
import { useThreeRigAssets } from './rigAssetStore';
import { getRigCategory } from './faceAndOutfitPainter';

export interface ProceduralCharacter3DProps {
  appearance: PlayerAppearance;
  characterForm?: CharacterFormIndex;
  isGhost?: boolean;
  isWerewolfAlly?: boolean;
  isRevealedMayor?: boolean;
  isSilenced?: boolean;
  isSpeaking?: boolean;
  reducedMotion?: boolean;
  seatPhase?: number;
  previewMode?: boolean;
}

const SKIN_WITH_CAPE = new Set<CharacterSkinId>([
  'piccolo',
  'uchiha',
  'sung_jin_woo',
  'gohan',
  'batman',
  'aizen',
]);

const SKIN_WITH_TRENCHCOAT = new Set<CharacterSkinId>([
  'uchiha',
  'sung_jin_woo',
  'jotaro',
  'aizen',
]);

export const ProceduralCharacter3D: React.FC<ProceduralCharacter3DProps> = React.memo(
  ({
    appearance,
    characterForm: propCharacterForm,
    isGhost = false,
    isWerewolfAlly = false,
    isRevealedMayor = false,
    isSilenced = false,
    isSpeaking = false,
    reducedMotion = false,
    seatPhase = 0,
  }) => {
    const sceneAssets = useSceneAssets();
    const shirtColor = appearance.shirtColor || '#2563eb';
    const hatStyle: HatStyle = appearance.hatStyle || 'none';
    const hatColor = appearance.hatColor || '#1e293b';
    const skinColor = appearance.skinColor || '#f5cba7';
    const accessory: AccessoryStyle = appearance.accessory || 'none';
    const characterSkin: CharacterSkinId = appearance.characterSkin || 'none';
    const characterForm: CharacterFormIndex =
      propCharacterForm ?? appearance.characterForm ?? 0;
    const auraPose: AuraPoseId = appearance.auraPose || 'none';
    const auraEmote: AuraEmoteId = appearance.auraEmote || 'none';

    const isSlimeForm =
      characterSkin === 'rimuru_tempest' && characterForm === 0;
    const category = getRigCategory(characterSkin);
    const isChibi = category === 'chibi_female' && !isSlimeForm;
    const isHeroic = category === 'heroic_male';
    const isVillager = category === 'stylized_villager';

    const rig = useThreeRigAssets(
      characterSkin,
      characterForm,
      skinColor,
      shirtColor
    );
    const hatMat = useSharedColorMaterial(hatColor, 0.72, 0.05);

    // Articulated rig refs
    const rigGroupRef = useRef<THREE.Group>(null);
    const hipsGroupRef = useRef<THREE.Group>(null);
    const leftLegGroupRef = useRef<THREE.Group>(null);
    const rightLegGroupRef = useRef<THREE.Group>(null);
    const leftKneeGroupRef = useRef<THREE.Group>(null);
    const rightKneeGroupRef = useRef<THREE.Group>(null);
    const torsoRef = useRef<THREE.Group>(null);
    const leftArmGroupRef = useRef<THREE.Group>(null);
    const rightArmGroupRef = useRef<THREE.Group>(null);
    const leftForearmGroupRef = useRef<THREE.Group>(null);
    const rightForearmGroupRef = useRef<THREE.Group>(null);
    const headRef = useRef<THREE.Group>(null);
    const capeRef = useRef<THREE.Group>(null);
    const twinTailLRef = useRef<THREE.Group>(null);
    const twinTailRRef = useRef<THREE.Group>(null);
    const hairFlowRef = useRef<THREE.Group>(null);
    const blinkLidsRef = useRef<THREE.Mesh>(null);
    const haloRef = useRef<THREE.Mesh>(null);
    const slimeGroupRef = useRef<THREE.Group>(null);

    const blinkStateRef = useRef({ nextBlink: 2.2 + (seatPhase % 2.5), timer: 0 });

    // Procedural animation loop
    useFrame((state, rawDelta) => {
      const dt = Math.min(rawDelta, 0.05);
      const t = state.clock.elapsedTime;
      const phase = seatPhase * 1.13;

      if (isSlimeForm) {
        if (slimeGroupRef.current && !reducedMotion) {
          const bounce = Math.abs(Math.sin(t * 2.6 + phase));
          const emoteBoost = auraEmote === 'rimuru_predator_bounce' ? 0.22 : 0;
          slimeGroupRef.current.position.y = bounce * (0.08 + emoteBoost);
          slimeGroupRef.current.scale.set(
            1 + (1 - bounce) * 0.06,
            1 - (1 - bounce) * 0.06 + bounce * 0.05,
            1 + (1 - bounce) * 0.06
          );
        }
        return;
      }

      if (!rigGroupRef.current || !hipsGroupRef.current || !torsoRef.current) return;

      let rigY = 0;
      let rigRotY = 0;
      let hipsY = 0;
      let torsoRotX = 0;
      let torsoRotY = 0;
      let torsoRotZ = 0;
      let headRotX = 0;
      let headRotY = 0;
      let headRotZ = 0;

      let lArmX = 0;
      let lArmZ = isChibi ? -0.26 : -0.18;
      let rArmX = 0;
      let rArmZ = isChibi ? 0.26 : 0.18;
      let lForeX = -0.12;
      let rForeX = -0.12;

      let lLegX = 0;
      let lLegZ = 0;
      let rLegX = 0;
      let rLegZ = 0;
      let lKneeX = 0;
      let rKneeX = 0;

      if (!reducedMotion) {
        const breathSpeed = isChibi ? 2.4 : 1.7;
        const breath = Math.sin(t * breathSpeed + phase);
        hipsY += breath * (isChibi ? 0.016 : 0.01);
        headRotY += Math.sin(t * 0.8 + phase) * 0.04;
        headRotZ += Math.sin(t * 1.1 + phase) * (isChibi ? 0.03 : 0.015);

        if (isSpeaking) {
          headRotX += Math.sin(t * 14) * 0.06;
          hipsY += Math.abs(Math.sin(t * 10)) * 0.012;
        }
      }

      // 6 Aura Poses
      switch (auraPose) {
        case 'piccolo_aura':
          lArmX = -0.68;
          lArmZ = 0.48;
          rArmX = -0.68;
          rArmZ = -0.48;
          lForeX = -0.85;
          rForeX = -0.85;
          break;
        case 'monarch_arise':
          rArmX = -1.1;
          rArmZ = 0.25;
          rForeX = -0.25;
          lArmZ = -0.22;
          torsoRotY = -0.16;
          headRotY += 0.14;
          break;
        case 'uchiha_perch':
          lArmX = -0.5;
          lArmZ = -0.55;
          rArmX = 0.28;
          rArmZ = 0.35;
          torsoRotY = -0.22;
          headRotY += 0.22;
          break;
        case 'gargoyle_brood':
          hipsY -= 0.14;
          torsoRotX = 0.24;
          lArmX = -0.4;
          lArmZ = -0.45;
          rArmX = -0.4;
          rArmZ = 0.45;
          lLegX = -0.35;
          rLegX = -0.35;
          lKneeX = 0.65;
          rKneeX = 0.65;
          break;
        case 'infinity_hover':
          rigY = 0.28 + (reducedMotion ? 0 : Math.sin(t * 2.2 + phase) * 0.07);
          lArmX = -0.25;
          lArmZ = -0.48;
          rArmX = -0.25;
          rArmZ = 0.48;
          lLegX = 0.18;
          lKneeX = 0.28;
          rLegX = -0.1;
          rKneeX = 0.15;
          break;
        default:
          break;
      }

      // 23 Emotes
      if (!reducedMotion && auraEmote !== 'none') {
        const beat = t * 6.5;
        switch (auraEmote) {
          case 'tsundere_stomp': {
            const stomp = Math.sin(t * 10.5);
            const bounce = Math.abs(Math.sin(t * 5.25));
            hipsY += bounce * 0.09;
            torsoRotZ = stomp * 0.12;
            headRotZ = -stomp * 0.16;
            lArmX = -0.7 + stomp * 0.35;
            rArmX = -0.7 - stomp * 0.35;
            lArmZ = 0.45;
            rArmZ = -0.45;
            lLegX = stomp > 0 ? -0.55 * stomp : 0.1;
            rLegX = stomp < 0 ? 0.55 * stomp : 0.1;
            lKneeX = stomp > 0 ? 0.5 * stomp : 0;
            rKneeX = stomp < 0 ? -0.5 * stomp : 0;
            break;
          }
          case 'astolfo_bunny_hop': {
            const hop = Math.abs(Math.sin(t * 7.8));
            rigY += hop * 0.22;
            lArmX = -2.35 + Math.sin(t * 15.6) * 0.14;
            rArmX = -2.35 - Math.sin(t * 15.6) * 0.14;
            lArmZ = 0.22;
            rArmZ = -0.22;
            lForeX = -0.35;
            rForeX = -0.35;
            headRotZ = Math.sin(t * 7.8) * 0.14;
            lLegX = -hop * 0.32;
            rLegX = -hop * 0.32;
            lKneeX = hop * 0.5;
            rKneeX = hop * 0.5;
            break;
          }
          case 'kurumi_zafkiel_time':
            rigY += Math.sin(t * 3.0) * 0.08 + 0.1;
            rArmX = -1.42;
            rArmZ = -0.08;
            lArmX = -0.4;
            lArmZ = 0.52;
            torsoRotY = -0.22 + Math.sin(t * 1.8) * 0.08;
            headRotY = 0.2;
            headRotZ = 0.08;
            break;
          case 'zero_two_darling_dance':
            rigRotY = (t * 2.8) % (Math.PI * 2);
            lArmX = -0.9;
            lArmZ = 0.7;
            rArmX = -0.9;
            rArmZ = -0.7;
            hipsY += Math.abs(Math.sin(t * 5.6)) * 0.06;
            break;
          case 'miku_leek_idol':
            rArmX = -1.35 + Math.sin(t * 12) * 0.25;
            rArmZ = -0.25 + Math.cos(t * 12) * 0.25;
            lArmX = -0.4;
            lArmZ = 0.45;
            hipsY += Math.abs(Math.sin(t * 6)) * 0.05;
            headRotZ = Math.sin(t * 6) * 0.12;
            break;
          case 'megumin_explosion':
            rArmX = -2.6;
            rArmZ = -0.22;
            lArmX = -0.5;
            lArmZ = 0.65;
            torsoRotX = -0.14;
            rigY += Math.sin(t * 4) * 0.04;
            break;
          case 'saber_excalibur_oath':
          case 'raiden_musou_slash':
          case 'asuna_starburst_flash':
            rArmX = -2.1 + Math.sin(t * 5) * 0.25;
            rArmZ = -0.12;
            lArmX = -1.8 + Math.sin(t * 5) * 0.25;
            lArmZ = 0.18;
            torsoRotX = 0.08;
            break;
          case 'makima_bang':
            rArmX = -1.5;
            rArmZ = -0.06;
            rForeX = -0.05;
            headRotZ = 0.1;
            break;
          case 'yor_thorn_dance':
          case 'rem_oni_flail':
            rigRotY = Math.sin(t * 3.6) * 0.65;
            lArmX = -1.1 + Math.sin(t * 7.2) * 0.45;
            rArmX = -1.1 - Math.sin(t * 7.2) * 0.45;
            lArmZ = 0.5;
            rArmZ = -0.5;
            break;
          case 'frieren_zoltraak':
          case 'nezuko_bakketsu_bloom':
          case 'hu_tao_spirit_march':
          case 'rimuru_predator_bounce':
            lArmX = -1.2 + Math.sin(t * 5) * 0.2;
            rArmX = -1.2 - Math.sin(t * 5) * 0.2;
            lArmZ = 0.35;
            rArmZ = -0.35;
            hipsY += Math.sin(t * 5) * 0.05;
            break;
          case 'piccolo_flex':
          case 'monarch_domain':
            lArmX = -0.75;
            lArmZ = 0.72;
            rArmX = -0.75;
            rArmZ = -0.72;
            lForeX = -0.6;
            rForeX = -0.6;
            torsoRotX = -0.12;
            rigY += 0.06 + Math.sin(t * 18) * 0.012;
            break;
          case 'heartburn_float':
            rigY += 0.3 + Math.sin(t * 3.5) * 0.06;
            lArmX = -0.2;
            lArmZ = 0.95;
            rArmX = -0.2;
            rArmZ = -0.95;
            torsoRotX = 0.18;
            break;
          case 'swag_walk':
            lLegX = Math.sin(beat) * 0.45;
            rLegX = -Math.sin(beat) * 0.45;
            lArmX = -Math.sin(beat) * 0.45;
            rArmX = Math.sin(beat) * 0.45;
            hipsY += Math.abs(Math.cos(beat)) * 0.04;
            break;
          default:
            hipsY += Math.sin(beat) * 0.04;
            lArmX = Math.sin(beat) * 0.35;
            rArmX = -Math.sin(beat) * 0.35;
            break;
        }
      }

      // Apply transforms
      rigGroupRef.current.position.y = rigY;
      rigGroupRef.current.rotation.y = rigRotY;
      hipsGroupRef.current.position.y = hipsY;
      torsoRef.current.rotation.set(torsoRotX, torsoRotY, torsoRotZ);

      if (headRef.current) {
        headRef.current.rotation.set(headRotX, headRotY, headRotZ);
      }
      if (leftArmGroupRef.current) {
        leftArmGroupRef.current.rotation.set(lArmX, 0, lArmZ);
      }
      if (rightArmGroupRef.current) {
        rightArmGroupRef.current.rotation.set(rArmX, 0, rArmZ);
      }
      if (leftForearmGroupRef.current) {
        leftForearmGroupRef.current.rotation.x = lForeX;
      }
      if (rightForearmGroupRef.current) {
        rightForearmGroupRef.current.rotation.x = rForeX;
      }
      if (leftLegGroupRef.current) {
        leftLegGroupRef.current.rotation.set(lLegX, 0, lLegZ);
      }
      if (rightLegGroupRef.current) {
        rightLegGroupRef.current.rotation.set(rLegX, 0, rLegZ);
      }
      if (leftKneeGroupRef.current) {
        leftKneeGroupRef.current.rotation.x = lKneeX;
      }
      if (rightKneeGroupRef.current) {
        rightKneeGroupRef.current.rotation.x = rKneeX;
      }

      // Secondary wind physics on hair, twin-tails, and capes
      if (!reducedMotion) {
        const wind = Math.sin(t * 2.3 + phase) * 0.065;
        const windFast = Math.sin(t * 3.8 + phase) * 0.04;
        if (capeRef.current) {
          capeRef.current.rotation.x =
            0.14 + Math.abs(wind) * 1.4 + (auraPose === 'infinity_hover' ? 0.25 : 0);
        }
        if (twinTailLRef.current) {
          twinTailLRef.current.rotation.z = 0.16 + wind;
          twinTailLRef.current.rotation.x = 0.12 + windFast;
        }
        if (twinTailRRef.current) {
          twinTailRRef.current.rotation.z = -0.16 - wind;
          twinTailRRef.current.rotation.x = 0.12 - windFast;
        }
        if (hairFlowRef.current) {
          hairFlowRef.current.rotation.x = 0.08 + wind * 0.85;
        }
        if (haloRef.current) {
          haloRef.current.rotation.z = t * 0.35;
        }

        // Natural procedural eye blink (~130ms every 3.5-5.5s)
        if (blinkLidsRef.current) {
          const bs = blinkStateRef.current;
          bs.timer += dt;
          if (bs.timer >= bs.nextBlink) {
            const elapsed = bs.timer - bs.nextBlink;
            if (elapsed < 0.13) {
              blinkLidsRef.current.visible = true;
              blinkLidsRef.current.scale.y = Math.sin((elapsed / 0.13) * Math.PI);
            } else {
              blinkLidsRef.current.visible = false;
              blinkLidsRef.current.scale.y = 0.01;
              bs.timer = 0;
              bs.nextBlink = 3.5 + (Math.sin(t * 13.7 + phase) + 1) * 1.0;
            }
          }
        }
      }
    });

    if (!sceneAssets) return null;

    // Rimuru Form 0 Slime
    if (isSlimeForm) {
      const { geometries: sg, materials: sm } = sceneAssets;
      const bodyMat = isGhost ? sm.ghost : sm.slimeBody;
      const coreMat = isGhost ? sm.ghost : sm.slimeCore;
      const eyeMat = isGhost ? sm.ghost : sm.slimeGoldenEye;
      return (
        <group>
          <group ref={slimeGroupRef}>
            <mesh
              position={[0, 0.22, 0]}
              geometry={sg.slimeDome}
              material={bodyMat}
              castShadow={!isGhost}
              receiveShadow={!isGhost}
            />
            <mesh
              position={[0, 0.07, 0]}
              geometry={sg.slimeBase}
              material={bodyMat}
              castShadow={!isGhost}
              receiveShadow={!isGhost}
            />
            <mesh
              position={[0, 0.24, 0]}
              geometry={sg.slimeCore}
              material={coreMat}
            />
            <mesh
              position={[-0.14, 0.34, 0.36]}
              geometry={sg.slimeEye}
              material={eyeMat}
            />
            <mesh
              position={[0.14, 0.34, 0.36]}
              geometry={sg.slimeEye}
              material={eyeMat}
            />
          </group>
          <AuraEffects3D
            characterSkin={characterSkin}
            characterForm={characterForm}
            auraPose={auraPose}
            auraEmote={auraEmote}
            isGhost={isGhost}
            reducedMotion={reducedMotion}
            seatPhase={seatPhase}
            mode="classic"
            showSkinCape={false}
          />
        </group>
      );
    }

    if (!rig) return null;

    const { store, pack } = rig;
    const g = store.geometries;
    const ghostMat = sceneAssets.materials.ghost;
    const castShadow = !isGhost;
    const receiveShadow = !isGhost;

    const headMat = isGhost ? ghostMat : pack.headMat;
    const torsoMat = isGhost ? ghostMat : pack.torsoMat;
    const skirtMat = isGhost ? ghostMat : pack.skirtMat;
    const armMat = isGhost ? ghostMat : pack.armMat;
    const forearmMat = isGhost ? ghostMat : pack.forearmMat;
    const handMat = isGhost ? ghostMat : pack.handMat;
    const legMat = isGhost ? ghostMat : pack.legMat;
    const bootMat = isGhost ? ghostMat : pack.bootMat;
    const hairMat = isGhost ? ghostMat : pack.hairMat;
    const showOutline = isChibi && !isGhost;

    const isRimuruPenguin =
      characterSkin === 'rimuru_tempest' && characterForm === 1;
    const isKurumiF0 = characterSkin === 'kurumi_tokisaki' && characterForm === 0;
    const isKurumiF1 = characterSkin === 'kurumi_tokisaki' && characterForm === 1;
    const isNezukoF1 = characterSkin === 'nezuko_kamado' && characterForm === 1;

    // Proportions by category
    const hipScale: [number, number, number] = isHeroic
      ? [1.05, 1.06, 1.05]
      : [1, 1, 1];
    const legY = isChibi ? 0.46 : isHeroic ? 0.8 : 0.78;
    const legX = isChibi ? 0.1 : 0.13;
    const kneeY = isChibi ? -0.2 : isHeroic ? -0.37 : -0.36;
    const bootY = isChibi ? -0.2 : -0.32;
    const torsoY = isChibi ? 0.46 : isHeroic ? 0.8 : 0.78;
    const shoulderY = isChibi ? 0.4 : isHeroic ? 0.62 : 0.56;
    const shoulderX = isChibi ? 0.23 : isHeroic ? 0.33 : 0.28;
    const elbowY = isChibi ? -0.16 : isHeroic ? -0.28 : -0.27;
    const handY = isChibi ? -0.15 : isHeroic ? -0.27 : -0.26;
    const neckY = isChibi ? 0.5 : isHeroic ? 0.74 : 0.68;
    const headY = isChibi ? 0.74 : isHeroic ? 0.96 : 0.9;

    const skirtGeo = (() => {
      if (!isChibi || isRimuruPenguin) return null;
      if (characterSkin === 'nezuko_kamado' || characterSkin === 'raiden_shogun') {
        return g.skirtKimono;
      }
      if (
        characterSkin === 'makima' ||
        characterSkin === 'hu_tao' ||
        characterSkin === 'yor_forger'
      ) {
        return g.coatLower;
      }
      if (
        characterSkin === 'zero_two' ||
        characterSkin === 'hatsune_miku' ||
        characterSkin === 'frieren' ||
        characterSkin === 'asuna_yuuki' ||
        characterSkin === 'astolfo'
      ) {
        return g.skirtPleated;
      }
      return g.skirtBell;
    })();

    const hideBlink = characterSkin === 'batman' || characterSkin === 'gojo';

    return (
      <group>
        <group ref={rigGroupRef}>
          <group ref={hipsGroupRef} scale={hipScale}>
            {/* LEFT LEG */}
            <group ref={leftLegGroupRef} position={[-legX, legY, 0]}>
              <mesh
                position={[0, isChibi ? -0.1 : -0.17, 0]}
                geometry={isChibi ? g.legThighChibi : g.legThighHeroic}
                material={legMat}
                castShadow={castShadow}
                receiveShadow={receiveShadow}
              />
              <group ref={leftKneeGroupRef} position={[0, kneeY, 0]}>
                <mesh
                  position={[0, isChibi ? -0.1 : -0.16, 0]}
                  geometry={isChibi ? g.legShinChibi : g.legShinHeroic}
                  material={isChibi ? legMat : bootMat}
                  castShadow={castShadow}
                  receiveShadow={receiveShadow}
                />
                <mesh
                  position={[0, bootY, 0.03]}
                  geometry={isChibi ? g.shoeChibi : g.bootHeroic}
                  material={bootMat}
                  castShadow={castShadow}
                />
                {!isChibi && (
                  <mesh
                    position={[0, bootY - 0.03, 0.09]}
                    geometry={g.bootToeHeroic}
                    material={bootMat}
                    castShadow={castShadow}
                  />
                )}
              </group>
            </group>

            {/* RIGHT LEG */}
            <group ref={rightLegGroupRef} position={[legX, legY, 0]}>
              <mesh
                position={[0, isChibi ? -0.1 : -0.17, 0]}
                geometry={isChibi ? g.legThighChibi : g.legThighHeroic}
                material={legMat}
                castShadow={castShadow}
                receiveShadow={receiveShadow}
              />
              <group ref={rightKneeGroupRef} position={[0, kneeY, 0]}>
                <mesh
                  position={[0, isChibi ? -0.1 : -0.16, 0]}
                  geometry={isChibi ? g.legShinChibi : g.legShinHeroic}
                  material={isChibi ? legMat : bootMat}
                  castShadow={castShadow}
                  receiveShadow={receiveShadow}
                />
                <mesh
                  position={[0, bootY, 0.03]}
                  geometry={isChibi ? g.shoeChibi : g.bootHeroic}
                  material={bootMat}
                  castShadow={castShadow}
                />
                {!isChibi && (
                  <mesh
                    position={[0, bootY - 0.03, 0.09]}
                    geometry={g.bootToeHeroic}
                    material={bootMat}
                    castShadow={castShadow}
                  />
                )}
              </group>
            </group>

            {/* TORSO & UPPER BODY */}
            <group ref={torsoRef} position={[0, torsoY, 0]}>
              {/* Sculpted Lathe Torso (rotated PI so u=0.5 faces +Z front) */}
              <mesh
                rotation={[0, Math.PI, 0]}
                geometry={
                  isRimuruPenguin
                    ? g.torsoPenguin
                    : isChibi
                      ? g.torsoChibi
                      : isHeroic
                        ? g.torsoHeroic
                        : g.torsoVillager
                }
                material={torsoMat}
                castShadow={castShadow}
                receiveShadow={receiveShadow}
              />
              {showOutline && (
                <mesh
                  rotation={[0, Math.PI, 0]}
                  scale={[1.04, 1.02, 1.04]}
                  geometry={isRimuruPenguin ? g.torsoPenguin : g.torsoChibi}
                  material={store.outlineMat}
                />
              )}

              {/* Skirt / Lower Coat */}
              {skirtGeo && (
                <group position={[0, 0.04, 0]}>
                  <mesh
                    rotation={[0, Math.PI, 0]}
                    geometry={skirtGeo}
                    material={skirtMat}
                    castShadow={castShadow}
                    receiveShadow={receiveShadow}
                  />
                  {showOutline && (
                    <mesh
                      rotation={[0, Math.PI, 0]}
                      scale={[1.03, 1.015, 1.03]}
                      geometry={skirtGeo}
                      material={store.outlineMat}
                    />
                  )}
                </group>
              )}

              {/* Heroic Trenchcoat Lower */}
              {isHeroic && SKIN_WITH_TRENCHCOAT.has(characterSkin) && (
                <mesh
                  position={[0, 0.08, 0]}
                  rotation={[0, Math.PI, 0]}
                  geometry={g.coatLower}
                  material={torsoMat}
                  castShadow={castShadow}
                />
              )}

              {/* Sculpted Neck */}
              <mesh
                position={[0, neckY, 0]}
                geometry={g.neckSmooth}
                material={isGhost ? ghostMat : pack.handMat}
                castShadow={castShadow}
              />

              {/* Kurumi Form 1 Red Chest Rose */}
              {isKurumiF1 && (
                <group position={[0, 0.34, 0.175]} scale={0.78}>
                  <mesh geometry={g.roseCupOuter} material={isGhost ? ghostMat : store.roseOuter} />
                  <mesh position={[0, 0, 0.02]} geometry={g.roseCupMid} material={isGhost ? ghostMat : store.roseInner} />
                  <mesh position={[0, 0, 0.035]} geometry={g.roseBudCore} material={isGhost ? ghostMat : store.roseInner} />
                </group>
              )}

              {/* Heroic Cape */}
              {SKIN_WITH_CAPE.has(characterSkin) && (
                <group ref={capeRef} position={[0, 0.56, -0.17]} rotation={[0.14, 0, 0]}>
                  <mesh
                    geometry={sceneAssets.geometries.capeBody}
                    material={
                      isGhost
                        ? ghostMat
                        : characterSkin === 'piccolo' || characterSkin === 'aizen'
                          ? store.whiteToon
                          : store.blackToon
                    }
                    castShadow={castShadow}
                  />
                </group>
              )}

              {/* Revealed Mayor Sash */}
              {isRevealedMayor && (
                <mesh
                  position={[0, 0.28, 0]}
                  rotation={[0, 0, 0.52]}
                  geometry={sceneAssets.geometries.mayorSash}
                  material={isGhost ? ghostMat : sceneAssets.materials.goldMetal}
                />
              )}

              {/* LEFT ARM */}
              <group ref={leftArmGroupRef} position={[-shoulderX, shoulderY, 0]}>
                {isHeroic && (
                  <mesh
                    position={[0, 0.02, 0]}
                    scale={characterSkin === 'piccolo' ? [1.55, 0.72, 1.25] : [1, 1, 1]}
                    geometry={g.shoulderCapHeroic}
                    material={
                      characterSkin === 'piccolo'
                        ? isGhost
                          ? ghostMat
                          : store.whiteToon
                        : armMat
                    }
                    castShadow={castShadow}
                  />
                )}
                {isRimuruPenguin ? (
                  <mesh
                    position={[-0.04, -0.15, 0]}
                    rotation={[0, 0, 0.18]}
                    geometry={g.penguinFlipper}
                    material={isGhost ? ghostMat : store.penguinNavy}
                    castShadow={castShadow}
                  />
                ) : (
                  <>
                    <mesh
                      position={[0, isChibi ? -0.09 : -0.14, 0]}
                      geometry={isChibi ? g.armUpperChibi : g.armUpperHeroic}
                      material={armMat}
                      castShadow={castShadow}
                    />
                    <group ref={leftForearmGroupRef} position={[0, elbowY, 0]}>
                      <mesh
                        position={[0, isChibi ? -0.08 : -0.13, 0]}
                        geometry={isChibi ? g.armForeChibi : g.armForeHeroic}
                        material={forearmMat}
                        castShadow={castShadow}
                      />
                      <mesh
                        position={[0, handY, 0]}
                        geometry={isChibi ? g.handChibi : g.fistHeroic}
                        material={handMat}
                        castShadow={castShadow}
                      />
                      {characterSkin === 'astolfo' && (
                        <mesh
                          position={[0, -0.06, 0]}
                          geometry={g.astolfoGauntlet}
                          material={isGhost ? ghostMat : store.astolfoWhite}
                        />
                      )}
                      {characterSkin === 'sung_jin_woo' && (
                        <mesh
                          position={[0, handY - 0.06, 0.18]}
                          rotation={[Math.PI / 2, 0, 0]}
                          geometry={g.daggerBlade}
                          material={isGhost ? ghostMat : store.daggerKasaka}
                        />
                      )}
                    </group>
                  </>
                )}
              </group>

              {/* RIGHT ARM */}
              <group ref={rightArmGroupRef} position={[shoulderX, shoulderY, 0]}>
                {isHeroic && (
                  <mesh
                    position={[0, 0.02, 0]}
                    scale={characterSkin === 'piccolo' ? [1.55, 0.72, 1.25] : [1, 1, 1]}
                    geometry={g.shoulderCapHeroic}
                    material={
                      characterSkin === 'piccolo'
                        ? isGhost
                          ? ghostMat
                          : store.whiteToon
                        : armMat
                    }
                    castShadow={castShadow}
                  />
                )}
                {isRimuruPenguin ? (
                  <mesh
                    position={[0.04, -0.15, 0]}
                    rotation={[0, 0, -0.18]}
                    geometry={g.penguinFlipper}
                    material={isGhost ? ghostMat : store.penguinNavy}
                    castShadow={castShadow}
                  />
                ) : (
                  <>
                    <mesh
                      position={[0, isChibi ? -0.09 : -0.14, 0]}
                      geometry={isChibi ? g.armUpperChibi : g.armUpperHeroic}
                      material={armMat}
                      castShadow={castShadow}
                    />
                    <group ref={rightForearmGroupRef} position={[0, elbowY, 0]}>
                      <mesh
                        position={[0, isChibi ? -0.08 : -0.13, 0]}
                        geometry={isChibi ? g.armForeChibi : g.armForeHeroic}
                        material={forearmMat}
                        castShadow={castShadow}
                      />
                      <mesh
                        position={[0, handY, 0]}
                        geometry={isChibi ? g.handChibi : g.fistHeroic}
                        material={handMat}
                        castShadow={castShadow}
                      />
                      {characterSkin === 'astolfo' && (
                        <mesh
                          position={[0, -0.06, 0]}
                          geometry={g.astolfoGauntlet}
                          material={isGhost ? ghostMat : store.astolfoWhite}
                        />
                      )}
                      {characterSkin === 'hatsune_miku' && (
                        <group position={[0, handY, 0.12]} rotation={[1.2, 0, 0]}>
                          <mesh geometry={g.mikuLeekStalk} material={isGhost ? ghostMat : store.leekWhite} />
                          <mesh position={[0, 0.24, 0]} geometry={g.mikuLeekLeaf} material={isGhost ? ghostMat : store.leekGreen} />
                        </group>
                      )}
                      {characterSkin === 'sung_jin_woo' && (
                        <mesh
                          position={[0, handY - 0.06, 0.18]}
                          rotation={[Math.PI / 2, 0, 0]}
                          geometry={g.daggerBlade}
                          material={isGhost ? ghostMat : store.daggerKnight}
                        />
                      )}
                      {(characterSkin === 'uchiha' || characterSkin === 'aizen') && (
                        <mesh
                          position={[0, handY - 0.06, 0.28]}
                          rotation={[Math.PI / 2, 0, 0]}
                          geometry={g.katanaBlade}
                          material={isGhost ? ghostMat : store.steelMetal}
                        />
                      )}
                      {characterSkin === 'batman' && (
                        <mesh
                          position={[0, handY, 0.14]}
                          geometry={g.batarangWing}
                          material={isGhost ? ghostMat : store.batarangMat}
                        />
                      )}
                    </group>
                  </>
                )}
              </group>

              {/* HEAD & SCULPTED HAIR */}
              <group ref={headRef} position={[0, headY, 0]}>
                {/* Seamless Head Mesh */}
                <mesh
                  geometry={
                    isChibi
                      ? g.headChibi
                      : isHeroic
                        ? g.headHeroic
                        : g.headStylized
                  }
                  material={headMat}
                  castShadow={castShadow}
                  receiveShadow={receiveShadow}
                />
                {showOutline && (
                  <mesh
                    scale={1.032}
                    geometry={g.headChibi}
                    material={store.outlineMat}
                  />
                )}

                {/* Procedural Blink Eyelid Shell */}
                {!hideBlink && (
                  <mesh
                    ref={blinkLidsRef}
                    visible={false}
                    scale={[1, 0.01, 1]}
                    geometry={
                      isChibi
                        ? g.blinkChibi
                        : isHeroic
                          ? g.blinkHeroic
                          : g.blinkStylized
                    }
                    material={isGhost ? ghostMat : pack.blinkLidMat}
                  />
                )}

                {/* CHIBI FEMALE SCULPTED HAIR & HEADGEAR */}
                {isChibi && (
                  <group>
                    <mesh
                      position={[0, 0.01, 0]}
                      geometry={g.hairCapChibi}
                      material={hairMat}
                      castShadow={castShadow}
                    />
                    {showOutline && (
                      <mesh
                        position={[0, 0.01, 0]}
                        scale={1.035}
                        geometry={g.hairCapChibi}
                        material={store.outlineMat}
                      />
                    )}

                    {/* Sculpted Curved Bangs */}
                    <mesh geometry={g.bangCenter} material={hairMat} />
                    <mesh geometry={g.bangLeft} material={hairMat} />
                    <mesh
                      geometry={
                        characterSkin === 'rem' ? g.remAsymBangR : g.bangRight
                      }
                      material={hairMat}
                    />
                    <mesh geometry={g.bangOuterL} material={hairMat} />
                    <mesh geometry={g.bangOuterR} material={hairMat} />
                    <mesh geometry={g.sideLockL} material={hairMat} />
                    <mesh geometry={g.sideLockR} material={hairMat} />

                    {/* Rimuru Form 1 Penguin Hood */}
                    {isRimuruPenguin && (
                      <group>
                        <mesh
                          position={[0, 0.02, -0.02]}
                          geometry={g.penguinHoodDome}
                          material={isGhost ? ghostMat : store.penguinNavy}
                          castShadow={castShadow}
                        />
                        <mesh
                          position={[0, 0.01, 0.16]}
                          geometry={g.penguinHoodRim}
                          material={isGhost ? ghostMat : store.penguinNavy}
                        />
                        <mesh
                          position={[0, 0.22, 0.27]}
                          rotation={[Math.PI / 2, 0, 0]}
                          geometry={g.penguinBeak}
                          material={isGhost ? ghostMat : store.penguinYellow}
                        />
                        <mesh
                          position={[-0.11, 0.26, 0.24]}
                          geometry={g.penguinEyePupil}
                          material={store.blackToon}
                        />
                        <mesh
                          position={[0.11, 0.26, 0.24]}
                          geometry={g.penguinEyePupil}
                          material={store.blackToon}
                        />
                      </group>
                    )}

                    {/* Kurumi Form 0 Astral Dress Twin-Tails, Frill Headdress & Zafkiel Halo */}
                    {isKurumiF0 && (
                      <>
                        <group ref={twinTailLRef} position={[-0.24, 0.14, -0.06]}>
                          <mesh geometry={g.twintailSweepL} material={hairMat} castShadow={castShadow} />
                        </group>
                        <group ref={twinTailRRef} position={[0.24, 0.14, -0.06]}>
                          <mesh geometry={g.twintailSweepR} material={hairMat} castShadow={castShadow} />
                        </group>
                        <mesh
                          position={[0, 0.04, 0.04]}
                          geometry={g.headdressArch}
                          material={isGhost ? ghostMat : store.orangeToon}
                        />
                        <mesh
                          position={[0, 0.05, 0.05]}
                          geometry={g.headdressLattice}
                          material={isGhost ? ghostMat : store.blackToon}
                        />
                        <mesh
                          position={[-0.25, 0.06, 0.04]}
                          geometry={g.headdressRibbonL}
                          material={isGhost ? ghostMat : store.crimsonToon}
                        />
                        <mesh
                          position={[0.25, 0.06, 0.04]}
                          geometry={g.headdressRibbonR}
                          material={isGhost ? ghostMat : store.crimsonToon}
                        />
                        <mesh
                          ref={haloRef}
                          position={[0, 0.05, -0.36]}
                          geometry={g.zafkielHaloDisc}
                          material={isGhost ? ghostMat : store.zafkielHaloMat}
                        />
                      </>
                    )}

                    {/* Kurumi Form 1 Gothic Maid Long Curtain + Hair Roses */}
                    {isKurumiF1 && (
                      <>
                        <group ref={hairFlowRef} position={[0, 0, -0.02]}>
                          <mesh geometry={g.longWaveCurtain} material={hairMat} castShadow={castShadow} />
                        </group>
                        <group position={[0.2, 0.21, 0.08]} scale={0.95}>
                          <mesh geometry={g.roseCupOuter} material={isGhost ? ghostMat : store.roseOuter} />
                          <mesh position={[0, 0, 0.02]} geometry={g.roseCupMid} material={isGhost ? ghostMat : store.roseInner} />
                        </group>
                        <group position={[0.25, 0.14, 0.06]} scale={0.65}>
                          <mesh geometry={g.roseCupOuter} material={isGhost ? ghostMat : store.roseOuter} />
                        </group>
                      </>
                    )}

                    {/* Astolfo Pink Hair + White Streak + Bunny Ears + Braid */}
                    {characterSkin === 'astolfo' && (
                      <>
                        <mesh
                          geometry={g.astolfoWhiteStreak}
                          material={isGhost ? ghostMat : store.astolfoWhite}
                        />
                        <group position={[0, 0.2, -0.02]}>
                          <mesh
                            geometry={g.astolfoBunnyEarL}
                            material={isGhost ? ghostMat : store.astolfoGreenBow}
                          />
                          <mesh
                            geometry={g.astolfoBunnyEarR}
                            material={isGhost ? ghostMat : store.astolfoGreenBow}
                          />
                        </group>
                        <group ref={hairFlowRef} position={[0, -0.04, -0.04]}>
                          <mesh geometry={g.braidLong} material={hairMat} />
                        </group>
                      </>
                    )}

                    {/* Hatsune Miku Ultra Twin-Tails */}
                    {characterSkin === 'hatsune_miku' && (
                      <>
                        <group ref={twinTailLRef} position={[-0.24, 0.14, -0.06]}>
                          <mesh geometry={g.twintailUltraL} material={hairMat} castShadow={castShadow} />
                        </group>
                        <group ref={twinTailRRef} position={[0.24, 0.14, -0.06]}>
                          <mesh geometry={g.twintailUltraR} material={hairMat} castShadow={castShadow} />
                        </group>
                      </>
                    )}

                    {/* Frieren / Hu Tao Mid Twin-Tails */}
                    {(characterSkin === 'frieren' || characterSkin === 'hu_tao') && (
                      <>
                        <group ref={twinTailLRef} position={[-0.24, 0.14, -0.06]}>
                          <mesh geometry={g.twintailMidL} material={hairMat} castShadow={castShadow} />
                        </group>
                        <group ref={twinTailRRef} position={[0.24, 0.14, -0.06]}>
                          <mesh geometry={g.twintailMidR} material={hairMat} castShadow={castShadow} />
                        </group>
                      </>
                    )}

                    {/* Long Curtain Hair (Nezuko, Zero Two, Yor, Asuna) */}
                    {(characterSkin === 'nezuko_kamado' ||
                      characterSkin === 'zero_two' ||
                      characterSkin === 'yor_forger' ||
                      characterSkin === 'asuna_yuuki') && (
                      <group ref={hairFlowRef} position={[0, 0, -0.02]}>
                        <mesh geometry={g.longWaveCurtain} material={hairMat} castShadow={castShadow} />
                      </group>
                    )}

                    {/* Bob Cut (Rem, Megumin) */}
                    {(characterSkin === 'rem' || characterSkin === 'megumin') && (
                      <mesh
                        position={[0, 0, -0.02]}
                        geometry={g.bobCurtain}
                        material={hairMat}
                      />
                    )}

                    {/* Braid (Makima, Raiden Shogun) */}
                    {(characterSkin === 'makima' || characterSkin === 'raiden_shogun') && (
                      <group ref={hairFlowRef} position={[0, -0.04, -0.22]}>
                        <mesh geometry={g.braidLong} material={hairMat} />
                      </group>
                    )}

                    {/* Saber Bun & Ahoge */}
                    {characterSkin === 'saber_artoria' && (
                      <>
                        <mesh position={[0, 0.14, -0.26]} geometry={g.saberBun} material={hairMat} />
                        <mesh geometry={g.saberAhoge} material={hairMat} />
                      </>
                    )}

                    {/* Zero Two Red Horns */}
                    {characterSkin === 'zero_two' && (
                      <>
                        <mesh
                          position={[-0.14, 0.28, 0.1]}
                          rotation={[0.2, 0, 0.28]}
                          geometry={g.astolfoStarFin}
                          material={isGhost ? ghostMat : store.crimsonToon}
                        />
                        <mesh
                          position={[0.14, 0.28, 0.1]}
                          rotation={[0.2, 0, -0.28]}
                          geometry={g.astolfoStarFin}
                          material={isGhost ? ghostMat : store.crimsonToon}
                        />
                      </>
                    )}

                    {/* Nezuko Demon Horn (Form 1) */}
                    {isNezukoF1 && (
                      <mesh
                        position={[0.12, 0.29, 0.14]}
                        rotation={[0.25, 0, -0.22]}
                        geometry={g.astolfoStarFin}
                        material={isGhost ? ghostMat : store.whiteToon}
                      />
                    )}

                    {/* Megumin Witch Hat */}
                    {characterSkin === 'megumin' && (
                      <group position={[0, 0.16, 0]} scale={1.08}>
                        <HatMesh
                          hatStyle="witch"
                          assets={sceneAssets}
                          hatMat={isGhost ? ghostMat : store.crimsonToon}
                          isGhost={isGhost}
                          showDefaultHair={false}
                        />
                      </group>
                    )}

                    {/* Hu Tao Hat */}
                    {characterSkin === 'hu_tao' && (
                      <group position={[0, 0.16, 0]} scale={1.02}>
                        <mesh
                          position={[0, 0.12, 0]}
                          geometry={sceneAssets.geometries.strawBrim}
                          material={isGhost ? ghostMat : store.blackToon}
                        />
                        <mesh
                          position={[0, 0.2, 0]}
                          geometry={sceneAssets.geometries.strawCrown}
                          material={isGhost ? ghostMat : store.blackToon}
                        />
                      </group>
                    )}
                  </group>
                )}

                {/* HEROIC MALE SCULPTED HAIR & HEADGEAR */}
                {isHeroic && (
                  <group>
                    {characterSkin === 'piccolo' ? (
                      <>
                        <mesh
                          position={[0, 0.16, 0]}
                          geometry={sceneAssets.geometries.beanieDome}
                          material={isGhost ? ghostMat : store.whiteToon}
                          castShadow={castShadow}
                        />
                        <mesh
                          position={[0, 0.11, 0]}
                          geometry={sceneAssets.geometries.beanieBrim}
                          material={isGhost ? ghostMat : store.whiteToon}
                        />
                      </>
                    ) : characterSkin === 'batman' ? (
                      <>
                        <mesh
                          position={[0, 0.03, -0.01]}
                          geometry={g.hairCapHeroic}
                          material={isGhost ? ghostMat : store.blackToon}
                        />
                        <mesh
                          position={[-0.14, 0.26, 0]}
                          rotation={[0, 0, 0.08]}
                          geometry={g.astolfoStarFin}
                          material={isGhost ? ghostMat : store.blackToon}
                        />
                        <mesh
                          position={[0.14, 0.26, 0]}
                          rotation={[0, 0, -0.08]}
                          geometry={g.astolfoStarFin}
                          material={isGhost ? ghostMat : store.blackToon}
                        />
                      </>
                    ) : (
                      <>
                        <mesh
                          position={[0, 0.01, 0]}
                          geometry={g.hairCapHeroic}
                          material={hairMat}
                          castShadow={castShadow}
                        />
                        {(characterSkin === 'gohan' ||
                          characterSkin === 'gojo' ||
                          characterSkin === 'uchiha') && (
                          <>
                            <mesh geometry={g.heroicSpikeCenter} material={hairMat} castShadow={castShadow} />
                            <mesh geometry={g.heroicSpikeSideL} material={hairMat} castShadow={castShadow} />
                            <mesh geometry={g.heroicSpikeSideR} material={hairMat} castShadow={castShadow} />
                          </>
                        )}
                        {(characterSkin === 'sung_jin_woo' ||
                          characterSkin === 'aizen') && (
                          <>
                            <mesh geometry={g.heroicPartedBangL} material={hairMat} />
                            <mesh geometry={g.heroicPartedBangR} material={hairMat} />
                            {characterSkin === 'aizen' && (
                              <mesh geometry={g.aizenForeheadStrand} material={hairMat} />
                            )}
                          </>
                        )}
                        {characterSkin === 'jotaro' && (
                          <group position={[0, 0.14, 0.02]}>
                            <mesh
                              geometry={sceneAssets.geometries.strawCrown}
                              material={isGhost ? ghostMat : store.blackToon}
                            />
                            <mesh
                              position={[0, -0.04, 0.14]}
                              rotation={[0.12, 0, 0]}
                              geometry={sceneAssets.geometries.strawBrim}
                              scale={[0.7, 0.6, 0.65]}
                              material={isGhost ? ghostMat : store.blackToon}
                            />
                          </group>
                        )}
                      </>
                    )}
                  </group>
                )}

                {/* DEFAULT STYLIZED VILLAGER HAT */}
                {isVillager && hatMat && (
                  <HatMesh
                    hatStyle={hatStyle}
                    assets={sceneAssets}
                    hatMat={hatMat}
                    isGhost={isGhost}
                    showDefaultHair={true}
                  />
                )}

                {/* Werewolf Ally Ears */}
                {isWerewolfAlly && (
                  <group position={[0, 0.24, 0]}>
                    <mesh
                      position={[-0.14, 0.08, 0]}
                      rotation={[0, 0, 0.2]}
                      geometry={sceneAssets.geometries.wolfEarOuter}
                      material={isGhost ? ghostMat : sceneAssets.materials.wolfEarOuter}
                    />
                    <mesh
                      position={[0.14, 0.08, 0]}
                      rotation={[0, 0, -0.2]}
                      geometry={sceneAssets.geometries.wolfEarOuter}
                      material={isGhost ? ghostMat : sceneAssets.materials.wolfEarOuter}
                    />
                  </group>
                )}

                {/* Silenced Padlock */}
                {isSilenced && (
                  <group position={[0, -0.08, 0.3]}>
                    <mesh
                      geometry={sceneAssets.geometries.padlockBody}
                      material={sceneAssets.materials.goldMetal}
                    />
                    <mesh
                      position={[0, 0.06, 0]}
                      geometry={sceneAssets.geometries.padlockShackle}
                      material={store.steelMetal}
                    />
                  </group>
                )}
              </group>
            </group>
          </group>
        </group>

        {/* Villager Accessories (scarf, glasses, halo, cape, aura) */}
        {isVillager && accessory !== 'none' && (
          <AccessoryMesh
            accessory={accessory}
            assets={sceneAssets}
            accentColor={shirtColor}
            isGhost={isGhost}
            reducedMotion={reducedMotion}
            seatPhase={seatPhase}
            variant="standing"
          />
        )}

        {/* Aura & Cinematic Transformation FX */}
        <AuraEffects3D
          characterSkin={characterSkin}
          characterForm={characterForm}
          auraPose={auraPose}
          auraEmote={auraEmote}
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          seatPhase={seatPhase}
          mode="classic"
          showSkinCape={false}
        />
      </group>
    );
  }
);
