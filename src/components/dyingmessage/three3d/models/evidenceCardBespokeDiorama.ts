import * as THREE from 'three';
import { Evidence3DPropDescriptor } from './propClassifier';
import { createDioramaMaterials } from './dioramas/dioramaShared';
import { applyAppearanceBespoke3DDiorama } from './dioramas/appearanceDiorama';
import { applyPersonalityBespoke3DDiorama } from './dioramas/personalityDiorama';
import { applyLifestyleBespoke3DDiorama } from './dioramas/lifestyleDiorama';

/**
 * Adds bespoke card-specific 3D diorama components and structural props
 * for every card in Appearance (50), Personality (50), and Lifestyle (50)
 * so that all 200 cards (including 50 Avatar/Vibe cards) possess 200 genuinely
 * distinct 3D geometric assemblies (zero duplicate shapes).
 */
export function applyCardBespoke3DDiorama(
  group: THREE.Group,
  descriptor: Evidence3DPropDescriptor
): boolean {
  const mats = createDioramaMaterials(descriptor);

  if (descriptor.cardId.startsWith('app_')) {
    return applyAppearanceBespoke3DDiorama(group, descriptor, mats);
  }
  if (descriptor.cardId.startsWith('per_')) {
    return applyPersonalityBespoke3DDiorama(group, descriptor, mats);
  }
  if (descriptor.cardId.startsWith('life_')) {
    return applyLifestyleBespoke3DDiorama(group, descriptor, mats);
  }

  return (
    applyAppearanceBespoke3DDiorama(group, descriptor, mats) ||
    applyPersonalityBespoke3DDiorama(group, descriptor, mats) ||
    applyLifestyleBespoke3DDiorama(group, descriptor, mats)
  );
}
