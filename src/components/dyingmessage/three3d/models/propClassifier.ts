import { DyingMessageEvidenceCard } from '../../../../data/dyingMessageCards';
import {
  Card3DOverrideConfig,
  Evidence3DPatternType,
  Evidence3DPropArchetype,
  Evidence3DPropDescriptor,
  Evidence3DSubVariant,
} from './propClassifier/types';
import { APPEARANCE_3D_PROP_REGISTRY } from './propClassifier/appearanceRegistry';
import { PERSONALITY_3D_PROP_REGISTRY } from './propClassifier/personalityRegistry';
import { LIFESTYLE_3D_PROP_REGISTRY } from './propClassifier/lifestyleRegistry';
import { AVATAR_VIBE_3D_PROP_REGISTRY } from './propClassifier/avatarVibeRegistry';
import { resolveCard3DPropDescriptorWithRegistry } from './propClassifier/resolveDescriptor';

export type {
  Card3DOverrideConfig,
  Evidence3DPatternType,
  Evidence3DPropArchetype,
  Evidence3DPropDescriptor,
  Evidence3DSubVariant,
};

export {
  APPEARANCE_3D_PROP_REGISTRY,
  PERSONALITY_3D_PROP_REGISTRY,
  LIFESTYLE_3D_PROP_REGISTRY,
  AVATAR_VIBE_3D_PROP_REGISTRY,
};

/**
 * Exhaustive 1:1 registry mapping all 200 Dying Message cards to their exact 3D prop,
 * sub-variant, material palette, and Thai 3D label.
 */
export const CARD_ID_3D_PROP_REGISTRY: Record<string, Card3DOverrideConfig> = {
  ...APPEARANCE_3D_PROP_REGISTRY,
  ...PERSONALITY_3D_PROP_REGISTRY,
  ...LIFESTYLE_3D_PROP_REGISTRY,
  ...AVATAR_VIBE_3D_PROP_REGISTRY,
};

/**
 * Resolves any Dying Message card into a deterministic 3D Prop Descriptor.
 * Priority 1: Direct lookup in `CARD_ID_3D_PROP_REGISTRY` (covers all 200 cards 1:1).
 * Priority 2: Safe keyword classification fallback.
 */
export function resolveCard3DPropDescriptor(
  card: DyingMessageEvidenceCard
): Evidence3DPropDescriptor {
  return resolveCard3DPropDescriptorWithRegistry(card, CARD_ID_3D_PROP_REGISTRY);
}
