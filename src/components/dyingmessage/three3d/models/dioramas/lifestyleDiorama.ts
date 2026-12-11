import * as THREE from 'three';
import { Evidence3DPropDescriptor } from '../propClassifier';
import { DioramaMaterials } from './dioramaShared';

/**
 * Bespoke 3D diorama components for all 50 Lifestyle cards (`life_*`).
 * Returns `true` if a bespoke assembly was applied for `descriptor.cardId`.
 */
export function applyLifestyleBespoke3DDiorama(
  group: THREE.Group,
  descriptor: Evidence3DPropDescriptor,
  mats: DioramaMaterials
): boolean {
  const { accentMat, primaryMat, woodMat, steelMat, ivoryMat, darkMat, glassMat } =
    mats;

  switch (descriptor.cardId) {
    case 'life_seat_corner': {
      const cornerBeacon = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.36, 0.14),
        accentMat
      );
      cornerBeacon.position.set(-0.34, 0.26, -0.34);
      group.add(cornerBeacon);
      return true;
    }
    case 'life_seated_near_host': {
      const hostCrown = new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.028, 10, 6),
        accentMat
      );
      hostCrown.rotation.x = Math.PI / 2;
      hostCrown.position.set(0, 0.38, 0.46);
      group.add(hostCrown);
      return true;
    }
    case 'life_phone_in_hand': {
      for (let i = -1; i <= 1; i++) {
        const fingerGrip = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.032, 0.12, 8, 10),
          accentMat
        );
        fingerGrip.position.set(0.24, 0.22 + i * 0.08, i * 0.12);
        group.add(fingerGrip);
      }
      return true;
    }
    case 'life_left_handed_use': {
      const miniPhone = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.32, 0.04),
        accentMat
      );
      miniPhone.position.set(-0.18, 0.28, 0.08);
      miniPhone.rotation.z = 0.22;
      group.add(miniPhone);
      return true;
    }
    case 'life_right_handed_use': {
      const miniPhone = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.32, 0.04),
        accentMat
      );
      miniPhone.position.set(0.18, 0.28, 0.08);
      miniPhone.rotation.z = -0.22;
      group.add(miniPhone);
      return true;
    }
    case 'life_caffeine_lover': {
      for (let i = -1; i <= 1; i++) {
        const pearl = new THREE.Mesh(
          new THREE.SphereGeometry(0.042, 10, 10),
          accentMat
        );
        pearl.position.set(i * 0.08, 0.07, 0.18);
        group.add(pearl);
      }
      return true;
    }
    case 'life_ring_accessory_table': {
      const tray = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.34, 0.04, 24),
        woodMat
      );
      tray.position.y = 0.03;
      group.add(tray);
      return true;
    }
    case 'life_jacket_hanging': {
      const chairBack = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.58, 0.06),
        woodMat
      );
      chairBack.position.set(0, 0.04, -0.11);
      group.add(chairBack);
      return true;
    }
    case 'life_carries_jacket': {
      const lapRoll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.54, 16),
        accentMat
      );
      lapRoll.rotation.z = Math.PI / 2;
      lapRoll.position.set(0, -0.28, 0.12);
      group.add(lapRoll);
      return true;
    }
    case 'life_cap_on_table': {
      group.rotation.z = Math.PI;
      group.position.y = 0.42;
      const tableSlab = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.03, 24),
        woodMat
      );
      tableSlab.position.y = 0.38;
      group.add(tableSlab);
      return true;
    }
    case 'life_watch_left_wrist': {
      const leftWrist = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.21, 0.52, 20),
        woodMat
      );
      leftWrist.rotation.z = Math.PI / 2;
      leftWrist.position.set(-0.08, 0.28, 0);
      group.add(leftWrist);
      return true;
    }
    case 'life_watch_right_wrist': {
      const rightWrist = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.19, 0.52, 20),
        accentMat
      );
      rightWrist.rotation.z = Math.PI / 2;
      rightWrist.position.set(0.08, 0.28, 0);
      group.add(rightWrist);
      return true;
    }
    case 'life_glasses_cleaning_cloth': {
      const droplet = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.14, 14),
        primaryMat
      );
      droplet.position.set(0.16, 0.32, 0.12);
      group.add(droplet);
      return true;
    }
    case 'life_dark_phone_case': {
      const magRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.022, 10, 24),
        accentMat
      );
      magRing.rotation.y = Math.PI / 2;
      magRing.position.set(-0.04, 0.28, 0);
      group.add(magRing);
      return true;
    }
    case 'life_colorful_case': {
      const popKnob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.055, 0.07, 18),
        accentMat
      );
      popKnob.rotation.z = Math.PI / 2;
      popKnob.position.set(-0.05, 0.26, 0);
      group.add(popKnob);
      return true;
    }
    case 'life_phone_face_down': {
      const tableMat = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.03, 0.44),
        woodMat
      );
      tableMat.position.set(0, 0.02, 0);
      group.add(tableMat);
      return true;
    }
    case 'life_tablet_ipad_beside': {
      const folioStand = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.34, 3),
        primaryMat
      );
      folioStand.position.set(-0.14, 0.18, -0.08);
      group.add(folioStand);
      const stylus = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.48, 12),
        accentMat
      );
      stylus.rotation.z = Math.PI / 2;
      stylus.position.set(0, 0.08, 0.26);
      group.add(stylus);
      return true;
    }
    case 'life_hydro_flask': {
      const bootRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.195, 0.195, 0.12, 24),
        accentMat
      );
      bootRing.position.y = 0.07;
      group.add(bootRing);
      return true;
    }
    case 'life_boba_straw': {
      const domeLid = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
        primaryMat
      );
      domeLid.position.y = 0.52;
      group.add(domeLid);
      return true;
    }
    case 'life_seat_left': {
      const leftSeatGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.16, 16),
        accentMat
      );
      leftSeatGlow.position.set(-0.38, 0.18, 0);
      group.add(leftSeatGlow);
      const arrowCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.18, 4),
        accentMat
      );
      arrowCone.rotation.z = Math.PI / 2;
      arrowCone.position.set(-0.38, 0.38, 0);
      group.add(arrowCone);
      return true;
    }
    case 'life_seat_right': {
      const rightSeatGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.16, 16),
        accentMat
      );
      rightSeatGlow.position.set(0.38, 0.18, 0);
      group.add(rightSeatGlow);
      const arrowCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.18, 4),
        accentMat
      );
      arrowCone.rotation.z = -Math.PI / 2;
      arrowCone.position.set(0.38, 0.38, 0);
      group.add(arrowCone);
      return true;
    }
    case 'life_seat_opposite': {
      const oppBeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.03, 0.72),
        accentMat
      );
      oppBeam.position.set(0, 0.3, 0);
      group.add(oppBeam);
      for (const side of [-1, 1]) {
        const oppNode = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 14, 14),
          side === 1 ? accentMat : primaryMat
        );
        oppNode.position.set(0, 0.32, side * 0.36);
        group.add(oppNode);
      }
      return true;
    }
    case 'life_seat_center': {
      const centerHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.025, 10, 28),
        accentMat
      );
      centerHalo.rotation.x = Math.PI / 2;
      centerHalo.position.set(0, 0.36, 0);
      group.add(centerHalo);
      const centerBeacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.1, 0),
        accentMat
      );
      centerBeacon.position.set(0, 0.5, 0);
      group.add(centerBeacon);
      return true;
    }
    case 'life_seated_near_door': {
      const doorFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.44, 0.05),
        woodMat
      );
      doorFrame.position.set(0.32, 0.24, -0.22);
      doorFrame.rotation.y = -0.35;
      group.add(doorFrame);
      const exitSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.07, 0.06),
        accentMat
      );
      exitSign.position.set(0.32, 0.49, -0.22);
      exitSign.rotation.y = -0.35;
      group.add(exitSign);
      return true;
    }
    case 'life_clear_phone_case': {
      const clearShell = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.54, 0.09),
        glassMat
      );
      clearShell.position.set(0, 0.3, 0);
      group.add(clearShell);
      return true;
    }
    case 'life_drink_iced_cup': {
      for (let i = -1; i <= 1; i++) {
        const iceCube = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.08, 0.08),
          glassMat
        );
        iceCube.position.set(i * 0.075, 0.54, (i % 2) * 0.04);
        iceCube.rotation.set(0.3 * i, 0.4, 0.2);
        group.add(iceCube);
      }
      return true;
    }
    case 'life_drink_hot_mug': {
      const coaster = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.028, 20),
        woodMat
      );
      coaster.position.set(0, 0.015, 0);
      group.add(coaster);
      for (let i = -1; i <= 1; i++) {
        const steamPuff = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 12, 12),
          ivoryMat
        );
        steamPuff.position.set(i * 0.07, 0.58 + Math.abs(i) * 0.06, 0);
        group.add(steamPuff);
      }
      return true;
    }
    case 'life_water_bottle': {
      const petSleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.38, 18),
        glassMat
      );
      petSleeve.position.set(0, 0.24, 0);
      group.add(petSleeve);
      const screwCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 0.07, 14),
        accentMat
      );
      screwCap.position.set(0, 0.52, 0);
      group.add(screwCap);
      return true;
    }
    case 'life_car_keys_table': {
      const keyFob = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.05, 0.26),
        darkMat
      );
      keyFob.position.set(-0.22, 0.04, 0.18);
      keyFob.rotation.y = 0.4;
      group.add(keyFob);
      const fobButton = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.02, 12),
        accentMat
      );
      fobButton.position.set(-0.22, 0.07, 0.18);
      group.add(fobButton);
      return true;
    }
    case 'life_backpack_shoulder': {
      for (const side of [-1, 1]) {
        const strap = new THREE.Mesh(
          new THREE.TorusGeometry(0.16, 0.026, 8, 18, Math.PI),
          accentMat
        );
        strap.rotation.y = Math.PI / 2;
        strap.position.set(side * 0.14, 0.26, -0.16);
        group.add(strap);
      }
      return true;
    }
    case 'life_tote_bag_cloth': {
      const ecoBadge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.025, 16),
        accentMat
      );
      ecoBadge.rotation.x = Math.PI / 2;
      ecoBadge.position.set(0, 0.24, 0.14);
      group.add(ecoBadge);
      const stitchLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.022, 0.02),
        ivoryMat
      );
      stitchLine.position.set(0, 0.36, 0.14);
      group.add(stitchLine);
      return true;
    }
    case 'life_mints_gum': {
      const tinBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.06, 0.2),
        steelMat
      );
      tinBox.position.set(0, 0.04, 0.22);
      group.add(tinBox);
      for (let i = -1; i <= 1; i++) {
        const mintPill = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.035, 0.025, 12),
          accentMat
        );
        mintPill.position.set(i * 0.08, 0.08, 0.22);
        group.add(mintPill);
      }
      return true;
    }
    case 'life_smart_watch_tracker': {
      const pulseRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.018, 10, 22),
        accentMat
      );
      pulseRing.position.set(0, 0.28, 0.11);
      group.add(pulseRing);
      return true;
    }
    case 'life_wired_earphones': {
      const jackPlug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.14, 10),
        steelMat
      );
      jackPlug.position.set(0.24, 0.1, 0.16);
      jackPlug.rotation.z = -0.35;
      group.add(jackPlug);
      const micPod = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.11, 0.035),
        ivoryMat
      );
      micPod.position.set(-0.22, 0.2, 0.14);
      group.add(micPod);
      return true;
    }
    case 'life_tissues_wipes': {
      const tissueBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.14, 0.22),
        accentMat
      );
      tissueBox.position.set(0, 0.08, 0.14);
      group.add(tissueBox);
      const poppedSheet = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.16, 4),
        ivoryMat
      );
      poppedSheet.position.set(0, 0.21, 0.14);
      group.add(poppedSheet);
      return true;
    }
    case 'life_glasses_case_table': {
      const clamCase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.36, 3),
        woodMat
      );
      clamCase.rotation.z = Math.PI / 2;
      clamCase.position.set(0, 0.07, 0.18);
      group.add(clamCase);
      return true;
    }
    case 'life_powerbank_plugged': {
      const bankBrick = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.34, 0.08),
        darkMat
      );
      bankBrick.position.set(-0.26, 0.2, 0.06);
      group.add(bankBrick);
      const cableArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.018, 8, 18, Math.PI),
        accentMat
      );
      cableArc.rotation.z = Math.PI;
      cableArc.position.set(-0.12, 0.08, 0.08);
      group.add(cableArc);
      return true;
    }
    case 'life_phone_tilted': {
      group.rotation.x = -0.34;
      const cupProp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.1, 0.26, 16),
        accentMat
      );
      cupProp.position.set(0.22, 0.14, -0.14);
      group.add(cupProp);
      return true;
    }
    case 'life_energy_snack': {
      const pouch = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.36, 0.09),
        accentMat
      );
      pouch.position.set(-0.2, 0.2, -0.06);
      pouch.rotation.z = 0.16;
      group.add(pouch);
      const crimpTop = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.04, 0.025),
        steelMat
      );
      crimpTop.position.set(-0.23, 0.39, -0.06);
      crimpTop.rotation.z = 0.16;
      group.add(crimpTop);
      return true;
    }
    case 'life_lip_balm': {
      const yadomTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.28, 16),
        ivoryMat
      );
      yadomTube.position.set(0.24, 0.16, 0.12);
      group.add(yadomTube);
      const yadomCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.058, 0.09, 16),
        accentMat
      );
      yadomCap.position.set(0.24, 0.32, 0.12);
      group.add(yadomCap);
      return true;
    }
    case 'life_hand_sanitizer': {
      const sprayBottle = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.26, 0.09),
        glassMat
      );
      sprayBottle.position.set(-0.22, 0.15, 0.12);
      group.add(sprayBottle);
      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.04, 0.08, 12),
        ivoryMat
      );
      nozzle.position.set(-0.22, 0.31, 0.12);
      group.add(nozzle);
      return true;
    }
    case 'life_leather_wallet': {
      const walletFold = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.07, 0.24),
        woodMat
      );
      walletFold.position.set(0, 0.04, 0.16);
      group.add(walletFold);
      const cardTip = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.02, 0.12),
        accentMat
      );
      cardTip.position.set(0.06, 0.085, 0.24);
      group.add(cardTip);
      return true;
    }
    case 'life_scratch_paper': {
      const notepad = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.04, 0.32),
        ivoryMat
      );
      notepad.position.set(0, 0.03, 0.16);
      group.add(notepad);
      const penBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.012, 0.36, 10),
        accentMat
      );
      penBody.rotation.z = Math.PI / 2;
      penBody.rotation.y = 0.45;
      penBody.position.set(0.04, 0.07, 0.2);
      group.add(penBody);
      return true;
    }
    case 'life_wireless_earbuds_case': {
      const podBody = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.11, 0.1, 8, 16),
        ivoryMat
      );
      podBody.rotation.z = Math.PI / 2;
      podBody.position.set(0.2, 0.12, 0.18);
      group.add(podBody);
      const ledDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, 10, 10),
        accentMat
      );
      ledDot.position.set(0.2, 0.12, 0.29);
      group.add(ledDot);
      return true;
    }
    case 'life_keychain_plush': {
      const bearHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 16, 16),
        accentMat
      );
      bearHead.position.set(-0.24, 0.24, 0.14);
      group.add(bearHead);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(
          new THREE.SphereGeometry(0.042, 12, 12),
          accentMat
        );
        ear.position.set(-0.24 + side * 0.085, 0.33, 0.14);
        group.add(ear);
      }
      return true;
    }
    case 'life_sticker_phone': {
      const starSticker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.02, 5),
        accentMat
      );
      starSticker.rotation.x = Math.PI / 2;
      starSticker.position.set(-0.04, 0.38, -0.055);
      group.add(starSticker);
      const diaSticker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.06, 0),
        ivoryMat
      );
      diaSticker.scale.set(1, 1, 0.3);
      diaSticker.position.set(0.06, 0.2, -0.055);
      group.add(diaSticker);
      return true;
    }
    case 'life_handheld_fan': {
      const fanRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.024, 10, 24),
        ivoryMat
      );
      fanRing.position.set(0.24, 0.34, 0.1);
      group.add(fanRing);
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.12, 0.015),
          accentMat
        );
        blade.position.set(
          0.24 + Math.cos(ang) * 0.07,
          0.34 + Math.sin(ang) * 0.07,
          0.1
        );
        blade.rotation.z = ang;
        group.add(blade);
      }
      return true;
    }
    case 'life_crossbody_bag': {
      const slingStrap = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.026, 8, 24),
        accentMat
      );
      slingStrap.rotation.z = 0.68;
      slingStrap.position.set(0, 0.28, 0);
      group.add(slingStrap);
      const clipBuckle = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.06, 0.04),
        steelMat
      );
      clipBuckle.position.set(-0.18, 0.38, 0.06);
      group.add(clipBuckle);
      return true;
    }
    case 'life_charging_cable': {
      const wallPlug = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.16, 0.1),
        ivoryMat
      );
      wallPlug.position.set(-0.28, 0.12, 0.14);
      group.add(wallPlug);
      for (const side of [-1, 1]) {
        const prong = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.012, 0.07, 8),
          steelMat
        );
        prong.rotation.z = Math.PI / 2;
        prong.position.set(-0.37, 0.12 + side * 0.035, 0.14);
        group.add(prong);
      }
      return true;
    }
    case 'life_ring_pop_holder': {
      const gripDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.025, 18),
        steelMat
      );
      gripDisc.rotation.x = Math.PI / 2;
      gripDisc.position.set(0, 0.24, -0.055);
      group.add(gripDisc);
      const gripRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.095, 0.018, 10, 20),
        accentMat
      );
      gripRing.position.set(0, 0.19, -0.09);
      gripRing.rotation.x = 0.55;
      group.add(gripRing);
      return true;
    }
    default:
      return false;
  }
}
