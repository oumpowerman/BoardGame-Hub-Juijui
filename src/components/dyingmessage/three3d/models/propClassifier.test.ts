import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DYING_MESSAGE_ALL_CARDS } from '../../../../data/dyingmessage';
import { disposeObjectTree } from '../../../../utils/three3d/rendererCore';
import {
  CARD_ID_3D_PROP_REGISTRY,
  resolveCard3DPropDescriptor,
} from './propClassifier';
import { create3DPropForEvidenceCard } from './evidencePropsLifestyle';
import { applyCardBespoke3DDiorama } from './evidenceCardBespokeDiorama';

function computeGeometricSignature(group: THREE.Group): string {
  const parts: string[] = [];
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const geo = obj.geometry as THREE.BufferGeometry;
      const posAttr = geo.getAttribute('position');
      const vCount = posAttr ? posAttr.count : 0;
      const worldPos = new THREE.Vector3();
      const worldScale = new THREE.Vector3();
      const worldQuat = new THREE.Quaternion();
      obj.matrixWorld.decompose(worldPos, worldQuat, worldScale);
      parts.push(
        `${geo.type}:${vCount}@(${worldPos.x.toFixed(2)},${worldPos.y.toFixed(
          2
        )},${worldPos.z.toFixed(2)})s(${worldScale.x.toFixed(
          2
        )},${worldScale.y.toFixed(2)},${worldScale.z.toFixed(
          2
        )})q(${worldQuat.x.toFixed(2)},${worldQuat.y.toFixed(
          2
        )},${worldQuat.z.toFixed(2)})`
      );
    }
  });
  return parts.join('|');
}

describe('Dying Message 200-Card 3D Prop Classifier & Procedural Factory', () => {
  it('covers all 200 cards in DYING_MESSAGE_ALL_CARDS with 1:1 direct registry entries', () => {
    assert.equal(DYING_MESSAGE_ALL_CARDS.length, 200);
    for (const card of DYING_MESSAGE_ALL_CARDS) {
      assert.ok(
        CARD_ID_3D_PROP_REGISTRY[card.id] !== undefined,
        `Missing 3D registry entry for card.id=${card.id}`
      );
      const desc = resolveCard3DPropDescriptor(card);
      assert.equal(desc.cardId, card.id);
      assert.ok(desc.labelTh.length > 2);
    }
  });

  it('provides bespoke 3D diorama components for all 150 non-avatar cards (100% coverage)', () => {
    const nonAvatarCards = DYING_MESSAGE_ALL_CARDS.filter(
      (c) => c.category !== 'avatar_vibe'
    );
    assert.equal(nonAvatarCards.length, 150);

    for (const card of nonAvatarCards) {
      const desc = resolveCard3DPropDescriptor(card);
      const testGroup = new THREE.Group();
      const applied = applyCardBespoke3DDiorama(testGroup, desc);
      assert.equal(
        applied,
        true,
        `Missing bespoke 3D diorama for card.id=${card.id} (${card.titleTh})`
      );
      disposeObjectTree(testGroup);
    }
  });

  it('never misclassifies any of the 200 evidence cards as a crowbar', () => {
    for (const card of DYING_MESSAGE_ALL_CARDS) {
      const desc = resolveCard3DPropDescriptor(card);
      assert.notEqual(
        desc.archetype,
        'crowbar',
        `Card ${card.id} unexpectedly resolved to crowbar`
      );
    }
  });

  it('produces 200 distinct 3D geometric signatures across all 200 cards and cleanly disposes them', () => {
    const seenSignatures = new Map<string, string>();

    for (const card of DYING_MESSAGE_ALL_CARDS) {
      const { group, descriptor } = create3DPropForEvidenceCard(card, 1.0);
      let meshCount = 0;
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          meshCount += 1;
        }
      });
      assert.ok(
        meshCount >= 2,
        `Expected at least 2 meshes for card ${card.id}, got ${meshCount}`
      );
      assert.equal(group.userData.cardId, card.id);
      assert.equal(group.userData.subVariant, descriptor.subVariant);

      const sig = computeGeometricSignature(group);
      const existingCardId = seenSignatures.get(sig);
      assert.equal(
        existingCardId,
        undefined,
        `Duplicate 3D geometric signature between ${card.id} and ${existingCardId}`
      );
      seenSignatures.set(sig, card.id);

      disposeObjectTree(group);
    }

    assert.equal(seenSignatures.size, 200);
  });
});
