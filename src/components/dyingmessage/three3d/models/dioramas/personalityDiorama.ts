import * as THREE from 'three';
import { Evidence3DPropDescriptor } from '../propClassifier';
import { DioramaMaterials } from './dioramaShared';

/**
 * Bespoke 3D diorama components for all 50 Personality cards (`per_*`).
 * Returns `true` if a bespoke assembly was applied for `descriptor.cardId`.
 */
export function applyPersonalityBespoke3DDiorama(
  group: THREE.Group,
  descriptor: Evidence3DPropDescriptor,
  mats: DioramaMaterials
): boolean {
  const { accentMat, primaryMat, woodMat, steelMat, ivoryMat, darkMat } = mats;

  switch (descriptor.cardId) {
    case 'per_head_tilt': {
      group.rotation.z = 0.24;
      const qLoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.09, 0.024, 10, 20, Math.PI * 1.4),
        accentMat
      );
      qLoop.position.set(-0.28, 0.56, 0);
      group.add(qLoop);
      const qDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.035, 10, 10),
        accentMat
      );
      qDot.position.set(-0.28, 0.41, 0);
      group.add(qDot);
      return true;
    }
    case 'per_nods_agreement': {
      const nodArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.022, 10, 24, Math.PI * 0.8),
        accentMat
      );
      nodArc.rotation.y = Math.PI / 2;
      nodArc.position.set(0.22, 0.46, 0.1);
      group.add(nodArc);
      return true;
    }
    case 'per_rubs_eyes': {
      const leftArm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.045, 0.22, 8, 12),
        accentMat
      );
      leftArm.position.set(-0.14, 0.42, 0.16);
      leftArm.rotation.z = -0.45;
      group.add(leftArm);
      return true;
    }
    case 'per_sit_straight':
    case 'per_sits_straight': {
      const ruler = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.62, 0.05),
        accentMat
      );
      ruler.position.set(0, 0.32, -0.22);
      group.add(ruler);
      return true;
    }
    case 'per_adjusts_posture': {
      const chairWheelRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.026, 10, 28),
        accentMat
      );
      chairWheelRing.rotation.x = Math.PI / 2;
      chairWheelRing.position.y = 0.04;
      group.add(chairWheelRing);
      return true;
    }
    case 'per_feet_flat': {
      const floorPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.04, 0.36),
        accentMat
      );
      floorPlate.position.set(0, 0.02, 0.08);
      group.add(floorPlate);
      return true;
    }
    case 'per_talkative': {
      for (const side of [-1, 1]) {
        const chatBubble = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 14, 14),
          accentMat
        );
        chatBubble.position.set(side * 0.24, 0.48, 0.08);
        group.add(chatBubble);
      }
      return true;
    }
    case 'per_loud_projection': {
      for (let i = 1; i <= 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.12 + i * 0.055, 0.016, 10, 24),
          accentMat
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.24 + i * 0.09, 0.28, 0);
        group.add(ring);
      }
      return true;
    }
    case 'per_quiet_listener': {
      const lipSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 20, 18),
        primaryMat
      );
      lipSphere.position.y = 0.28;
      group.add(lipSphere);
      const hushFinger = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.04, 0.28, 8, 12),
        accentMat
      );
      hushFinger.position.set(0, 0.28, 0.18);
      group.add(hushFinger);
      return true;
    }
    case 'per_whisper_tone': {
      for (let i = -1; i <= 1; i++) {
        const ribbon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.025, 0.38, 12),
          accentMat
        );
        ribbon.rotation.z = Math.PI / 2;
        ribbon.position.set(0, 0.26 + i * 0.1, 0.08);
        group.add(ribbon);
      }
      return true;
    }
    case 'per_avoids_accusation': {
      const barrier1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.54, 0.05),
        primaryMat
      );
      barrier1.rotation.z = 0.65;
      barrier1.position.set(0, 0.28, -0.06);
      group.add(barrier1);
      const barrier2 = barrier1.clone();
      barrier2.rotation.z = -0.65;
      group.add(barrier2);
      return true;
    }
    case 'per_slow_measured': {
      const prism = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 0.44, 4),
        primaryMat
      );
      prism.position.y = 0.22;
      group.add(prism);
      const pendulum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.38, 10),
        accentMat
      );
      pendulum.position.set(0, 0.24, 0.12);
      pendulum.rotation.z = 0.35;
      group.add(pendulum);
      return true;
    }
    case 'per_neutral_vibe': {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.04, 0.04),
        accentMat
      );
      beam.position.y = 0.42;
      group.add(beam);
      for (const side of [-1, 1]) {
        const pan = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.08, 0.05, 16),
          primaryMat
        );
        pan.position.set(side * 0.22, 0.22, 0);
        group.add(pan);
      }
      return true;
    }
    case 'per_clears_throat': {
      const popFilter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20),
        accentMat
      );
      popFilter.rotation.x = Math.PI / 2;
      popFilter.position.set(0, 0.32, 0.14);
      group.add(popFilter);
      return true;
    }
    case 'per_deflects_question': {
      const boomerang = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.05, 12, 24, Math.PI * 1.15),
        accentMat
      );
      boomerang.position.y = 0.28;
      group.add(boomerang);
      return true;
    }
    case 'per_playful_tease': {
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(
          new THREE.ConeGeometry(0.09, 0.28, 14),
          side === -1 ? primaryMat : accentMat
        );
        horn.position.set(side * 0.14, 0.32, 0);
        horn.rotation.z = side * -0.45;
        group.add(horn);
        const bell = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 12, 12),
          accentMat
        );
        bell.position.set(side * 0.24, 0.44, 0);
        group.add(bell);
      }
      return true;
    }
    case 'per_serious_analytic': {
      const heights = [0.18, 0.3, 0.44];
      heights.forEach((h, idx) => {
        const col = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, h, 0.1),
          idx === 2 ? accentMat : primaryMat
        );
        col.position.set((idx - 1) * 0.15, h / 2 + 0.04, 0);
        group.add(col);
      });
      return true;
    }
    case 'per_looks_at_timer': {
      const watchRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.035, 12, 28),
        primaryMat
      );
      watchRing.position.y = 0.26;
      group.add(watchRing);
      const topClicker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.09, 12),
        accentMat
      );
      topClicker.position.set(0, 0.51, 0);
      group.add(topClicker);
      return true;
    }
    case 'per_eye_contact': {
      for (const side of [-0.1, 0.1]) {
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, 0.28, 10),
          accentMat
        );
        beam.rotation.x = Math.PI / 2;
        beam.position.set(side, 0.38, 0.26);
        group.add(beam);
      }
      return true;
    }
    case 'per_deep_sigh': {
      for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.04 + i * 0.02, 12, 12),
          accentMat
        );
        puff.position.set(0.06 * i, 0.22 - i * 0.03, 0.2 + i * 0.08);
        group.add(puff);
      }
      return true;
    }
    case 'per_blushes_cheeks': {
      for (const side of [-1, 1]) {
        const blush = new THREE.Mesh(
          new THREE.SphereGeometry(0.06, 12, 12),
          accentMat
        );
        blush.position.set(side * 0.17, 0.28, 0.15);
        group.add(blush);
      }
      return true;
    }
    case 'per_bites_lip': {
      const teeth = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.03, 0.05),
        ivoryMat
      );
      teeth.position.set(0, 0.24, 0.16);
      group.add(teeth);
      return true;
    }
    case 'per_calm_breathing': {
      const aura = new THREE.Mesh(
        new THREE.TorusGeometry(0.34, 0.018, 10, 32),
        accentMat
      );
      aura.position.y = 0.32;
      group.add(aura);
      return true;
    }
    case 'per_confident_smirk': {
      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.028, 0.04),
        accentMat
      );
      brow.position.set(0.11, 0.46, 0.15);
      brow.rotation.z = 0.32;
      group.add(brow);
      return true;
    }
    case 'per_looks_at_floor': {
      group.rotation.x = 0.38;
      const floorDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.02, 24),
        accentMat
      );
      floorDisc.position.y = 0.02;
      group.add(floorDisc);
      return true;
    }
    case 'per_still_hands': {
      const cushion = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.06, 0.28),
        accentMat
      );
      cushion.position.y = 0.06;
      group.add(cushion);
      return true;
    }
    case 'per_finger_tap': {
      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.016, 10, 24),
        primaryMat
      );
      ring2.rotation.x = Math.PI / 2;
      ring2.position.set(-0.06, 0.56, 0);
      group.add(ring2);
      return true;
    }
    case 'per_hair_touch': {
      const hairStrand = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.035, 10, 20, Math.PI),
        accentMat
      );
      hairStrand.position.set(0, 0.42, 0.06);
      group.add(hairStrand);
      return true;
    }
    case 'per_interlocks_fingers': {
      for (let i = -1; i <= 1; i++) {
        const link = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10),
          accentMat
        );
        link.rotation.z = Math.PI / 2;
        link.position.set(0, 0.22 + i * 0.07, 0.08);
        group.add(link);
      }
      return true;
    }
    case 'per_taps_chair': {
      const chairEdge = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.08, 0.16),
        accentMat
      );
      chairEdge.position.set(0, 0.1, 0);
      group.add(chairEdge);
      return true;
    }
    case 'per_drink_sips': {
      group.rotation.z = 0.28;
      const drop = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 12, 12),
        accentMat
      );
      drop.position.set(-0.22, 0.58, 0);
      group.add(drop);
      return true;
    }
    case 'per_fast_talker': {
      for (let i = 0; i < 2; i++) {
        const chevron = new THREE.Mesh(
          new THREE.ConeGeometry(0.11, 0.18, 4),
          accentMat
        );
        chevron.rotation.z = -Math.PI / 2;
        chevron.position.set(0.14 + i * 0.14, 0.28, 0.12);
        group.add(chevron);
      }
      return true;
    }
    case 'per_arms_crossed': {
      for (const side of [-1, 1]) {
        const foldedArm = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.045, 0.24, 8, 12),
          accentMat
        );
        foldedArm.rotation.z = Math.PI / 2 + side * 0.24;
        foldedArm.position.set(0, 0.24 + side * 0.03, 0.15);
        group.add(foldedArm);
      }
      const guardBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.035, 0.03),
        steelMat
      );
      guardBar.position.set(0, 0.12, 0.18);
      group.add(guardBar);
      return true;
    }
    case 'per_chin_rest': {
      const supportArm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.04, 0.22, 8, 12),
        accentMat
      );
      supportArm.position.set(0.08, 0.16, 0.16);
      supportArm.rotation.z = 0.28;
      group.add(supportArm);
      for (let i = 0; i < 3; i++) {
        const thoughtDot = new THREE.Mesh(
          new THREE.SphereGeometry(0.035 + i * 0.015, 10, 10),
          ivoryMat
        );
        thoughtDot.position.set(0.2 + i * 0.06, 0.44 + i * 0.08, 0);
        group.add(thoughtDot);
      }
      return true;
    }
    case 'per_smile_laugh': {
      const smileArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.022, 10, 20, Math.PI),
        accentMat
      );
      smileArc.rotation.z = Math.PI;
      smileArc.position.set(0, 0.25, 0.17);
      group.add(smileArc);
      for (const side of [-1, 1]) {
        const sparkle = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.05, 0),
          accentMat
        );
        sparkle.position.set(side * 0.26, 0.48, 0.06);
        group.add(sparkle);
      }
      return true;
    }
    case 'per_poker_face': {
      const flatMouth = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.024, 0.03),
        darkMat
      );
      flatMouth.position.set(0, 0.23, 0.17);
      group.add(flatMouth);
      const aceCard = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.24, 0.02),
        ivoryMat
      );
      aceCard.position.set(0.26, 0.26, 0.08);
      aceCard.rotation.y = -0.35;
      group.add(aceCard);
      return true;
    }
    case 'per_eye_wander': {
      for (const side of [-1, 1]) {
        const sclera = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 12, 12),
          ivoryMat
        );
        sclera.position.set(side * 0.1, 0.34, 0.15);
        group.add(sclera);
        const shiftyPupil = new THREE.Mesh(
          new THREE.SphereGeometry(0.028, 10, 10),
          darkMat
        );
        shiftyPupil.position.set(side * 0.1 + 0.032, 0.34, 0.19);
        group.add(shiftyPupil);
      }
      return true;
    }
    case 'per_hand_gestures': {
      for (const side of [-1, 1]) {
        const motionArc = new THREE.Mesh(
          new THREE.TorusGeometry(0.16, 0.018, 8, 20, Math.PI * 0.65),
          accentMat
        );
        motionArc.position.set(side * 0.22, 0.36, 0.05);
        motionArc.rotation.z = side * -0.7;
        group.add(motionArc);
      }
      return true;
    }
    case 'per_lean_back': {
      group.rotation.x = -0.24;
      const backrest = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.42, 0.05),
        woodMat
      );
      backrest.position.set(0, 0.24, -0.2);
      backrest.rotation.x = -0.28;
      group.add(backrest);
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.12, 0.06),
        accentMat
      );
      pillow.position.set(0, 0.42, -0.18);
      group.add(pillow);
      return true;
    }
    case 'per_lean_forward': {
      group.rotation.x = 0.22;
      const frontDesk = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.05, 0.22),
        woodMat
      );
      frontDesk.position.set(0, 0.06, 0.24);
      group.add(frontDesk);
      const focusCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.2, 16),
        accentMat
      );
      focusCone.position.set(0, 0.18, 0.24);
      group.add(focusCone);
      return true;
    }
    case 'per_cross_legged': {
      for (const side of [-1, 1]) {
        const legBeam = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.055, 0.28, 8, 12),
          side === 1 ? accentMat : primaryMat
        );
        legBeam.rotation.z = side * 0.92;
        legBeam.position.set(0, 0.12 + (side === 1 ? 0.06 : 0), 0.12);
        group.add(legBeam);
      }
      return true;
    }
    case 'per_quick_decision': {
      const boltTop = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.24, 4),
        accentMat
      );
      boltTop.position.set(0.24, 0.44, 0.1);
      boltTop.rotation.z = -0.45;
      group.add(boltTop);
      const boltBottom = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.24, 4),
        accentMat
      );
      boltBottom.position.set(0.2, 0.24, 0.1);
      boltBottom.rotation.z = 2.68;
      group.add(boltBottom);
      return true;
    }
    case 'per_hesitant': {
      const balanceBeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.032, 0.032),
        steelMat
      );
      balanceBeam.position.set(0, 0.5, 0.08);
      balanceBeam.rotation.z = 0.26;
      group.add(balanceBeam);
      const qSphere = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.08, 0),
        accentMat
      );
      qSphere.position.set(-0.22, 0.46, 0.1);
      group.add(qSphere);
      return true;
    }
    case 'per_leader_vibe': {
      const crownRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.15, 0.025, 10, 6),
        accentMat
      );
      crownRing.rotation.x = Math.PI / 2;
      crownRing.position.set(0, 0.52, 0);
      group.add(crownRing);
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.035, 0.1, 4),
          accentMat
        );
        spike.position.set(Math.cos(ang) * 0.14, 0.58, Math.sin(ang) * 0.14);
        group.add(spike);
      }
      return true;
    }
    case 'per_detective_inquisitor': {
      const deskLampShade = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.16, 16),
        darkMat
      );
      deskLampShade.position.set(-0.22, 0.48, 0.06);
      deskLampShade.rotation.z = -0.55;
      group.add(deskLampShade);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 12, 12),
        accentMat
      );
      bulb.position.set(-0.18, 0.42, 0.08);
      group.add(bulb);
      return true;
    }
    case 'per_self_defense': {
      const octShield = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.04, 8),
        steelMat
      );
      octShield.rotation.x = Math.PI / 2;
      octShield.position.set(0, 0.28, 0.16);
      group.add(octShield);
      const shieldBoss = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 12, 12),
        accentMat
      );
      shieldBoss.position.set(0, 0.28, 0.19);
      group.add(shieldBoss);
      return true;
    }
    case 'per_yawn_stretch': {
      for (const side of [-1, 1]) {
        const stretchArm = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.042, 0.28, 8, 12),
          accentMat
        );
        stretchArm.position.set(side * 0.28, 0.44, 0.02);
        stretchArm.rotation.z = side * -0.52;
        group.add(stretchArm);
      }
      const yawnRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.065, 0.02, 10, 18),
        ivoryMat
      );
      yawnRing.position.set(0, 0.26, 0.17);
      group.add(yawnRing);
      return true;
    }
    case 'per_hand_on_neck': {
      const neckBrace = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.028, 10, 20, Math.PI * 1.15),
        accentMat
      );
      neckBrace.rotation.x = Math.PI / 2;
      neckBrace.position.set(0, 0.34, -0.08);
      group.add(neckBrace);
      const sweatBead = new THREE.Mesh(
        new THREE.ConeGeometry(0.036, 0.09, 10),
        ivoryMat
      );
      sweatBead.position.set(0.2, 0.46, 0.12);
      group.add(sweatBead);
      return true;
    }
    case 'per_points_finger': {
      const pointerBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.28, 12),
        accentMat
      );
      pointerBeam.rotation.x = Math.PI / 2;
      pointerBeam.position.set(0, 0.28, 0.22);
      group.add(pointerBeam);
      const targetRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.018, 10, 22),
        steelMat
      );
      targetRing.position.set(0, 0.28, 0.38);
      group.add(targetRing);
      return true;
    }
    case 'per_enthusiastic_clap': {
      for (const side of [-1, 1]) {
        const palmSlab = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.22, 0.15),
          primaryMat
        );
        palmSlab.position.set(side * 0.075, 0.32, 0.12);
        palmSlab.rotation.z = side * 0.22;
        group.add(palmSlab);
      }
      for (let i = 0; i < 4; i++) {
        const burst = new THREE.Mesh(
          new THREE.ConeGeometry(0.028, 0.11, 4),
          accentMat
        );
        const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
        burst.position.set(Math.cos(ang) * 0.14, 0.44 + Math.sin(ang) * 0.14, 0.12);
        burst.rotation.z = ang - Math.PI / 2;
        group.add(burst);
      }
      return true;
    }
    default:
      return false;
  }
}
