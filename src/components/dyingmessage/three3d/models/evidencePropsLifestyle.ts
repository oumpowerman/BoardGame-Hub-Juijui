import * as THREE from 'three';
import { DyingMessageEvidenceCard } from '../../../../data/dyingMessageCards';
import {
  Evidence3DPropDescriptor,
  resolveCard3DPropDescriptor,
} from './propClassifier';
import {
  createProcedural3DBeltAccessory,
  createProcedural3DCapHat,
  createProcedural3DGlasses,
  createProcedural3DHairStyle,
  createProcedural3DNecklace,
  createProcedural3DPantsBottoms,
  createProcedural3DPhysiqueFeature,
  createProcedural3DRingEarring,
  createProcedural3DShirt,
  createProcedural3DShoes,
  createProcedural3DWatchBracelet,
} from './evidencePropsWearables';
import {
  createProcedural3DCrowbar,
  createProcedural3DDrinkCup,
  createProcedural3DKeys,
  createProcedural3DMagnifyingGlass,
  createProcedural3DPhoneTablet,
  createProcedural3DSnackStationery,
  createProcedural3DTableSeating,
} from './evidencePropsItems';
import { createBespokeAvatarVibe3DModel } from './evidencePropsAvatarVibe';
import { applyCardBespoke3DDiorama } from './evidenceCardBespokeDiorama';
import {
  createProcedural3DBagWallet,
  createProcedural3DEarphones,
  createProcedural3DMaskGrooming,
} from './evidencePropsCarryGrooming';
import {
  createProcedural3DExpressionMask,
  createProcedural3DGestureBust,
  createProcedural3DHandAction,
} from './evidencePropsGestures';
import {
  createProcedural3DAvatarBadge,
  createProcedural3DVoiceTimer,
} from './evidencePropsAudioEmblems';

export {
  createProcedural3DBagWallet,
  createProcedural3DEarphones,
  createProcedural3DMaskGrooming,
  createProcedural3DGestureBust,
  createProcedural3DHandAction,
  createProcedural3DExpressionMask,
  createProcedural3DVoiceTimer,
  createProcedural3DAvatarBadge,
};

/**
 * Creates a floating 3D Holographic Card Emblem Medallion bearing the card's emoji & ID accent
 * so every single one of the 200 cards has an unmistakable per-card 3D signature.
 */
function createCardEmblemMedallion(
  descriptor: Evidence3DPropDescriptor
): THREE.Mesh {
  let tex: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const pColor = `#${descriptor.primaryColorHex.toString(16).padStart(6, '0')}`;
      const aColor = `#${descriptor.accentColorHex.toString(16).padStart(6, '0')}`;

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(64, 64, 58, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = aColor;
      ctx.lineWidth = 8;
      ctx.stroke();

      ctx.strokeStyle = pColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(64, 64, 48, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '56px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(descriptor.emblemEmoji || '🔍', 64, 66);

      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
    }
  }

  const discMat = new THREE.MeshStandardMaterial({
    ...(tex ? { map: tex } : { color: descriptor.primaryColorHex }),
    roughness: 0.22,
    metalness: 0.35,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: descriptor.accentColorHex,
    roughness: 0.2,
    metalness: 0.85,
  });

  const coin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.125, 0.024, 24),
    [rimMat, discMat, discMat]
  );
  coin.rotation.x = Math.PI / 2;
  coin.position.set(0.32, 0.44, 0.16);
  coin.rotation.y = -0.35;
  return coin;
}

/**
 * Master Factory: Builds the 3D prop model corresponding to any of the 200 Dying Message cards.
 */
export function create3DPropForEvidenceCard(
  card: DyingMessageEvidenceCard,
  scale = 1
): { group: THREE.Group; descriptor: Evidence3DPropDescriptor } {
  const descriptor = resolveCard3DPropDescriptor(card);
  let group: THREE.Group;

  if (card.category === 'avatar_vibe' || card.id.startsWith('ava_')) {
    group = createBespokeAvatarVibe3DModel(
      card.id,
      descriptor.primaryColorHex,
      descriptor.accentColorHex,
      scale
    );
  } else {
    switch (descriptor.archetype) {
      case 'crowbar':
        group = createProcedural3DCrowbar(scale);
        break;
      case 'necklace':
        group = createProcedural3DNecklace(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale
        );
        break;
      case 'shirt':
        group = createProcedural3DShirt(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant,
          descriptor.patternType
        );
        break;
      case 'pants_bottoms':
        group = createProcedural3DPantsBottoms(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'glasses':
        group = createProcedural3DGlasses(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'cap_hat':
        group = createProcedural3DCapHat(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale
        );
        break;
      case 'hair_style':
        group = createProcedural3DHairStyle(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'watch_bracelet':
        group = createProcedural3DWatchBracelet(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'ring_earring':
        group = createProcedural3DRingEarring(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'shoes':
        group = createProcedural3DShoes(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'belt_accessory':
        group = createProcedural3DBeltAccessory(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'physique_feature':
        group = createProcedural3DPhysiqueFeature(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'keys':
        group = createProcedural3DKeys(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'phone_tablet':
        group = createProcedural3DPhoneTablet(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'drink_cup':
        group = createProcedural3DDrinkCup(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'table_seating':
        group = createProcedural3DTableSeating(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'snack_stationery':
        group = createProcedural3DSnackStationery(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'bag_wallet':
        group = createProcedural3DBagWallet(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'earphones':
        group = createProcedural3DEarphones(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'mask_grooming':
        group = createProcedural3DMaskGrooming(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'magnifying_glass':
        group = createProcedural3DMagnifyingGlass(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale
        );
        break;
      case 'posture_bust':
        group = createProcedural3DGestureBust(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'hand_action':
        group = createProcedural3DHandAction(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'expression_mask':
        group = createProcedural3DExpressionMask(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'voice_timer':
        group = createProcedural3DVoiceTimer(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      default:
        group = createProcedural3DAvatarBadge(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
    }

    applyCardBespoke3DDiorama(group, descriptor);
  }

  const medallion = createCardEmblemMedallion(descriptor);
  if (medallion) {
    group.add(medallion);
  }

  group.userData = {
    cardId: descriptor.cardId,
    archetype: descriptor.archetype,
    subVariant: descriptor.subVariant,
    labelTh: descriptor.labelTh,
  };

  return { group, descriptor };
}
