import * as THREE from 'three';
import { Evidence3DPropDescriptor } from '../propClassifier';
import { DioramaMaterials } from './dioramaShared';

/**
 * Bespoke 3D diorama components for all 50 Appearance cards (`app_*`).
 * Returns `true` if a bespoke assembly was applied for `descriptor.cardId`.
 */
export function applyAppearanceBespoke3DDiorama(
  group: THREE.Group,
  descriptor: Evidence3DPropDescriptor,
  mats: DioramaMaterials
): boolean {
  const { accentMat, primaryMat, woodMat, steelMat, ivoryMat, darkMat, glassMat } =
    mats;

  switch (descriptor.cardId) {
    case 'app_dark_clothes': {
      const hood = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
        primaryMat
      );
      hood.position.set(0, 0.45, -0.05);
      group.add(hood);
      return true;
    }
    case 'app_light_clothes': {
      const hangerBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.52, 12),
        woodMat
      );
      hangerBar.rotation.z = Math.PI / 2;
      hangerBar.position.set(0, 0.44, 0);
      group.add(hangerBar);
      const hook = new THREE.Mesh(
        new THREE.TorusGeometry(0.065, 0.014, 10, 20, Math.PI * 1.3),
        accentMat
      );
      hook.position.set(0, 0.54, 0);
      group.add(hook);
      return true;
    }
    case 'app_solid_plain': {
      const foldedSlab = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.08, 0.24),
        accentMat
      );
      foldedSlab.position.set(-0.22, -0.18, 0.14);
      group.add(foldedSlab);
      return true;
    }
    case 'app_short_sleeves': {
      for (const side of [-1, 1]) {
        const cuff = new THREE.Mesh(
          new THREE.TorusGeometry(0.115, 0.025, 10, 20),
          accentMat
        );
        cuff.position.set(side * 0.52, 0.03, 0);
        cuff.rotation.z = side * 0.68;
        group.add(cuff);
      }
      return true;
    }
    case 'app_warm_bright_color': {
      const sunCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 16, 16),
        accentMat
      );
      sunCore.position.set(0, 0.08, 0.11);
      group.add(sunCore);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const ray = new THREE.Mesh(
          new THREE.ConeGeometry(0.03, 0.09, 6),
          accentMat
        );
        ray.position.set(Math.cos(ang) * 0.14, 0.08 + Math.sin(ang) * 0.14, 0.11);
        ray.rotation.z = ang - Math.PI / 2;
        group.add(ray);
      }
      return true;
    }
    case 'app_cool_tone': {
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.13, 0),
        accentMat
      );
      crystal.position.set(0, 0.06, 0.12);
      group.add(crystal);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.018, 10, 6),
        accentMat
      );
      ring.position.set(0, 0.06, 0.11);
      group.add(ring);
      return true;
    }
    case 'app_pastel_clothes': {
      for (let i = -1; i <= 1; i++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.075, 14, 14),
          accentMat
        );
        puff.position.set(i * 0.08, -0.15, 0.13);
        group.add(puff);
      }
      return true;
    }
    case 'app_earth_tone': {
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.22, 12),
        accentMat
      );
      leaf.rotation.z = -0.45;
      leaf.position.set(0.16, 0.14, 0.11);
      group.add(leaf);
      return true;
    }
    case 'app_linen_texture': {
      const spool = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.18, 16),
        woodMat
      );
      spool.position.set(-0.28, -0.16, 0.16);
      group.add(spool);
      return true;
    }
    case 'app_dyed_hair': {
      const brush = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.28, 0.03),
        accentMat
      );
      brush.position.set(0.28, 0.34, 0.12);
      brush.rotation.z = -0.35;
      group.add(brush);
      return true;
    }
    case 'app_dark_hair': {
      const combSpine = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.05, 0.03),
        accentMat
      );
      combSpine.position.set(0, 0.64, 0);
      group.add(combSpine);
      return true;
    }
    case 'app_fair_light_skin': {
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 0.12, 16),
        accentMat
      );
      canopy.position.set(0, 0.66, 0);
      group.add(canopy);
      return true;
    }
    case 'app_tan_warm_skin': {
      const sunHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.032, 12, 24),
        accentMat
      );
      sunHalo.position.set(0, 0.42, -0.12);
      group.add(sunHalo);
      return true;
    }
    case 'app_glasses_wire_frame': {
      for (const side of [-1, 1]) {
        const nosePad = new THREE.Mesh(
          new THREE.SphereGeometry(0.028, 10, 10),
          accentMat
        );
        nosePad.scale.set(0.6, 1.3, 0.8);
        nosePad.position.set(side * 0.055, 0.24, 0.14);
        group.add(nosePad);
      }
      return true;
    }
    case 'app_sporty_active': {
      const whistleBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.11, 14),
        accentMat
      );
      whistleBody.rotation.z = Math.PI / 2;
      whistleBody.position.set(0, -0.04, 0.14);
      group.add(whistleBody);
      return true;
    }
    case 'app_leather_accent': {
      for (const side of [-1, 1]) {
        const epaulet = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.035, 0.09),
          accentMat
        );
        epaulet.position.set(side * 0.28, 0.34, 0.02);
        epaulet.rotation.z = side * -0.18;
        group.add(epaulet);
      }
      return true;
    }
    case 'app_glasses': {
      const caseBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.07, 0.15),
        darkMat
      );
      caseBox.position.set(0, 0.04, 0.22);
      group.add(caseBox);
      const lensTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.05, 0.01, 8, 16),
        steelMat
      );
      lensTrim.rotation.x = Math.PI / 2;
      lensTrim.position.set(0.1, 0.08, 0.22);
      group.add(lensTrim);
      return true;
    }
    case 'app_no_glasses': {
      for (const side of [-1, 1]) {
        const irisRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.075, 0.015, 10, 20),
          accentMat
        );
        irisRing.position.set(side * 0.13, 0.36, 0.17);
        group.add(irisRing);
        const pupil = new THREE.Mesh(
          new THREE.SphereGeometry(0.032, 12, 12),
          darkMat
        );
        pupil.position.set(side * 0.13, 0.36, 0.18);
        group.add(pupil);
      }
      return true;
    }
    case 'app_long_hair': {
      for (const side of [-1, 1]) {
        const strand = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.055, 0.36, 8, 12),
          primaryMat
        );
        strand.position.set(side * 0.22, 0.22, -0.06);
        strand.rotation.z = side * 0.14;
        group.add(strand);
      }
      const clip = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.035, 0.04),
        accentMat
      );
      clip.position.set(0.22, 0.38, 0.04);
      group.add(clip);
      return true;
    }
    case 'app_short_hair': {
      const clipperBody = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.055, 0.2, 8, 12),
        darkMat
      );
      clipperBody.position.set(-0.28, 0.24, 0.12);
      clipperBody.rotation.z = 0.32;
      group.add(clipperBody);
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.045, 0.03),
        steelMat
      );
      blade.position.set(-0.33, 0.37, 0.12);
      blade.rotation.z = 0.32;
      group.add(blade);
      return true;
    }
    case 'app_wrist_watch': {
      const cushion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.15, 0.12, 20),
        ivoryMat
      );
      cushion.rotation.z = Math.PI / 2;
      cushion.position.set(0, 0.07, 0.18);
      group.add(cushion);
      const clasp = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.03, 0.06),
        steelMat
      );
      clasp.position.set(0, 0.15, 0.18);
      group.add(clasp);
      return true;
    }
    case 'app_footwear_sneakers': {
      for (const side of [-1, 1]) {
        const laceLoop = new THREE.Mesh(
          new THREE.TorusGeometry(0.055, 0.015, 8, 16),
          ivoryMat
        );
        laceLoop.position.set(side * 0.16, 0.26, 0.16);
        laceLoop.rotation.z = side * 0.4;
        group.add(laceLoop);
      }
      return true;
    }
    case 'app_sandals': {
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.03, 0.36),
        woodMat
      );
      plank.position.set(0, 0.015, 0);
      group.add(plank);
      for (const side of [-1, 1]) {
        const yStrap = new THREE.Mesh(
          new THREE.ConeGeometry(0.07, 0.14, 3),
          accentMat
        );
        yStrap.rotation.x = Math.PI / 2;
        yStrap.position.set(side * 0.15, 0.12, 0.08);
        group.add(yStrap);
      }
      return true;
    }
    case 'app_hat_cap': {
      const standPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.035, 0.22, 12),
        woodMat
      );
      standPole.position.set(0, 0.11, -0.02);
      group.add(standPole);
      const strapBuckle = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.045, 0.04),
        steelMat
      );
      strapBuckle.position.set(0, 0.22, -0.24);
      group.add(strapBuckle);
      return true;
    }
    case 'app_striped_pattern': {
      for (let i = 0; i < 3; i++) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.032, 0.03),
          i % 2 === 0 ? accentMat : ivoryMat
        );
        bar.position.set(0, 0.02 + i * 0.09, 0.13);
        group.add(bar);
      }
      return true;
    }
    case 'app_graphic_print': {
      const plaque = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 0.028, 5),
        accentMat
      );
      plaque.rotation.x = Math.PI / 2;
      plaque.position.set(0, 0.08, 0.13);
      group.add(plaque);
      return true;
    }
    case 'app_long_sleeves': {
      for (const side of [-1, 1]) {
        const sleeveTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.065, 0.055, 0.28, 12),
          primaryMat
        );
        sleeveTube.position.set(side * 0.44, -0.08, 0);
        sleeveTube.rotation.z = side * 0.26;
        group.add(sleeveTube);
        const cufflink = new THREE.Mesh(
          new THREE.SphereGeometry(0.026, 10, 10),
          steelMat
        );
        cufflink.position.set(side * 0.48, -0.2, 0.05);
        group.add(cufflink);
      }
      return true;
    }
    case 'app_rings_nails': {
      const polishBottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.085, 0.16, 14),
        glassMat
      );
      polishBottle.position.set(-0.24, 0.09, 0.16);
      group.add(polishBottle);
      const brushCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.035, 0.12, 12),
        accentMat
      );
      brushCap.position.set(-0.24, 0.22, 0.16);
      group.add(brushCap);
      return true;
    }
    case 'app_necklace': {
      const bustBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.15, 0.14, 16),
        darkMat
      );
      bustBase.position.set(0, 0.07, -0.04);
      group.add(bustBase);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.07, 0),
        accentMat
      );
      gem.position.set(0, 0.18, 0.18);
      group.add(gem);
      return true;
    }
    case 'app_earrings': {
      for (const side of [-1, 1]) {
        const dropChain = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8),
          steelMat
        );
        dropChain.position.set(side * 0.22, 0.12, 0);
        group.add(dropChain);
        const jewel = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.052, 0),
          accentMat
        );
        jewel.position.set(side * 0.22, 0.02, 0);
        group.add(jewel);
      }
      return true;
    }
    case 'app_tied_hair': {
      const scrunchie = new THREE.Mesh(
        new THREE.TorusGeometry(0.09, 0.036, 10, 20),
        accentMat
      );
      scrunchie.rotation.x = Math.PI * 0.35;
      scrunchie.position.set(0, 0.56, -0.14);
      group.add(scrunchie);
      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.32, 12),
        primaryMat
      );
      tail.position.set(0, 0.38, -0.22);
      tail.rotation.x = -0.35;
      group.add(tail);
      return true;
    }
    case 'app_face_mask': {
      const shield = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.18, 0.04),
        ivoryMat
      );
      shield.position.set(0, 0.19, 0.16);
      group.add(shield);
      for (const side of [-1, 1]) {
        const earLoop = new THREE.Mesh(
          new THREE.TorusGeometry(0.065, 0.01, 8, 16),
          accentMat
        );
        earLoop.rotation.y = Math.PI / 2;
        earLoop.position.set(side * 0.16, 0.2, 0.12);
        group.add(earLoop);
      }
      return true;
    }
    case 'app_jeans_denim': {
      const leatherPatch = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.08, 0.03),
        woodMat
      );
      leatherPatch.position.set(0.16, 0.32, 0.1);
      group.add(leatherPatch);
      for (const side of [-1, 1]) {
        const rivet = new THREE.Mesh(
          new THREE.SphereGeometry(0.022, 8, 8),
          accentMat
        );
        rivet.position.set(side * 0.22, 0.24, 0.11);
        group.add(rivet);
      }
      return true;
    }
    case 'app_shorts': {
      const flipTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.022, 10, 24, Math.PI),
        accentMat
      );
      flipTrim.rotation.x = Math.PI / 2;
      flipTrim.position.set(0, 0.08, 0.12);
      group.add(flipTrim);
      return true;
    }
    case 'app_tattoos': {
      const tattooRing = new THREE.Mesh(
        new THREE.TorusKnotGeometry(0.1, 0.02, 48, 8, 2, 3),
        accentMat
      );
      tattooRing.position.set(0.24, 0.24, 0.1);
      group.add(tattooRing);
      return true;
    }
    case 'app_bracelet': {
      for (let i = 0; i < 3; i++) {
        const bangle = new THREE.Mesh(
          new THREE.TorusGeometry(0.18 + i * 0.022, 0.014, 8, 24),
          i === 1 ? accentMat : steelMat
        );
        bangle.rotation.x = Math.PI / 2;
        bangle.position.set(0, 0.11 + i * 0.045, 0);
        group.add(bangle);
      }
      return true;
    }
    case 'app_curly_wavy_hair': {
      for (const side of [-1, 1]) {
        for (let r = 0; r < 2; r++) {
          const coil = new THREE.Mesh(
            new THREE.TorusGeometry(0.068, 0.022, 10, 16),
            primaryMat
          );
          coil.position.set(side * (0.24 + r * 0.04), 0.34 - r * 0.11, 0.04);
          coil.rotation.y = side * 0.5;
          group.add(coil);
        }
      }
      return true;
    }
    case 'app_bangs_fringe': {
      for (let i = -2; i <= 2; i++) {
        const fringeLock = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.12, 0.04),
          accentMat
        );
        fringeLock.position.set(i * 0.055, 0.44, 0.19);
        group.add(fringeLock);
      }
      return true;
    }
    case 'app_jacket_zip': {
      const zipperTrack = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.44, 0.03),
        steelMat
      );
      zipperTrack.position.set(0, 0.05, 0.115);
      group.add(zipperTrack);
      const pullTab = new THREE.Mesh(
        new THREE.ConeGeometry(0.038, 0.09, 4),
        accentMat
      );
      pullTab.rotation.x = Math.PI;
      pullTab.position.set(0, 0.2, 0.14);
      group.add(pullTab);
      return true;
    }
    case 'app_oversized': {
      const wideFrame = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.72, 12),
        woodMat
      );
      wideFrame.rotation.z = Math.PI / 2;
      wideFrame.position.set(0, 0.39, -0.04);
      group.add(wideFrame);
      const sizeTag = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.08, 0.02),
        accentMat
      );
      sizeTag.position.set(0.28, -0.14, 0.14);
      group.add(sizeTag);
      return true;
    }
    case 'app_collar_shirt': {
      for (const side of [-1, 1]) {
        const lapel = new THREE.Mesh(
          new THREE.ConeGeometry(0.075, 0.16, 3),
          ivoryMat
        );
        lapel.rotation.z = side * 2.4;
        lapel.position.set(side * 0.11, 0.25, 0.11);
        group.add(lapel);
      }
      for (let b = 0; b < 3; b++) {
        const button = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, 0.018, 10),
          accentMat
        );
        button.rotation.x = Math.PI / 2;
        button.position.set(0, 0.16 - b * 0.07, 0.12);
        group.add(button);
      }
      return true;
    }
    case 'app_smart_formal': {
      const tieBlade = new THREE.Mesh(
        new THREE.ConeGeometry(0.065, 0.34, 4),
        accentMat
      );
      tieBlade.rotation.z = Math.PI;
      tieBlade.scale.set(1, 1, 0.35);
      tieBlade.position.set(0, 0.06, 0.12);
      group.add(tieBlade);
      const tieBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.02, 0.03),
        steelMat
      );
      tieBar.position.set(0, 0.08, 0.14);
      group.add(tieBar);
      return true;
    }
    case 'app_sweatpants_jogger': {
      for (const side of [-1, 1]) {
        const drawstring = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8),
          ivoryMat
        );
        drawstring.position.set(side * 0.055, 0.22, 0.12);
        drawstring.rotation.z = side * -0.15;
        group.add(drawstring);
        const aglet = new THREE.Mesh(
          new THREE.SphereGeometry(0.02, 8, 8),
          accentMat
        );
        aglet.position.set(side * 0.07, 0.12, 0.12);
        group.add(aglet);
      }
      return true;
    }
    case 'app_belt_buckle': {
      const buckleFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.12, 0.04),
        steelMat
      );
      buckleFrame.position.set(0, 0.22, 0.16);
      group.add(buckleFrame);
      const prong = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8),
        accentMat
      );
      prong.rotation.z = Math.PI / 2;
      prong.position.set(0, 0.22, 0.185);
      group.add(prong);
      return true;
    }
    case 'app_tall_slender': {
      const rulerPost = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.68, 0.045),
        steelMat
      );
      rulerPost.position.set(-0.24, 0.34, 0);
      group.add(rulerPost);
      const topFlag = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.03, 0.05),
        accentMat
      );
      topFlag.position.set(-0.17, 0.66, 0);
      group.add(topFlag);
      return true;
    }
    case 'app_petite_compact': {
      const stepStool = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.07, 0.28),
        woodMat
      );
      stepStool.position.set(0, 0.035, 0);
      group.add(stepStool);
      const compactMarker = new THREE.Mesh(
        new THREE.ConeGeometry(0.07, 0.12, 4),
        accentMat
      );
      compactMarker.rotation.z = Math.PI;
      compactMarker.position.set(0.24, 0.44, 0);
      group.add(compactMarker);
      return true;
    }
    case 'app_clean_shaven': {
      const razorHandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.022, 0.28, 10),
        steelMat
      );
      razorHandle.position.set(-0.24, 0.18, 0.12);
      razorHandle.rotation.z = 0.25;
      group.add(razorHandle);
      const razorHead = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.045, 0.04),
        accentMat
      );
      razorHead.position.set(-0.27, 0.32, 0.12);
      razorHead.rotation.z = 0.25;
      group.add(razorHead);
      return true;
    }
    case 'app_beard_stubble': {
      for (const side of [-1, 1]) {
        const stache = new THREE.Mesh(
          new THREE.ConeGeometry(0.042, 0.14, 10),
          darkMat
        );
        stache.rotation.z = side * -Math.PI / 2.3;
        stache.position.set(side * 0.08, 0.23, 0.18);
        group.add(stache);
      }
      const goatee = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.11, 10),
        darkMat
      );
      goatee.rotation.x = Math.PI;
      goatee.position.set(0, 0.13, 0.17);
      group.add(goatee);
      return true;
    }
    case 'app_hair_accessory': {
      for (const side of [-1, 1]) {
        const bowWing = new THREE.Mesh(
          new THREE.ConeGeometry(0.095, 0.16, 4),
          accentMat
        );
        bowWing.rotation.z = side * (Math.PI / 2);
        bowWing.position.set(side * 0.11, 0.44, 0.14);
        group.add(bowWing);
      }
      const centerKnot = new THREE.Mesh(
        new THREE.SphereGeometry(0.048, 12, 12),
        ivoryMat
      );
      centerKnot.position.set(0, 0.44, 0.14);
      group.add(centerKnot);
      return true;
    }
    case 'app_high_socks': {
      for (const side of [-1, 1]) {
        const sockTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.068, 0.058, 0.28, 14),
          ivoryMat
        );
        sockTube.position.set(side * 0.14, 0.24, -0.02);
        group.add(sockTube);
        const stripe = new THREE.Mesh(
          new THREE.TorusGeometry(0.068, 0.015, 8, 18),
          accentMat
        );
        stripe.rotation.x = Math.PI / 2;
        stripe.position.set(side * 0.14, 0.34, -0.02);
        group.add(stripe);
      }
      return true;
    }
    default:
      return false;
  }
}
