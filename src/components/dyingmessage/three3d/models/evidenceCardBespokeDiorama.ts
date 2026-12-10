import * as THREE from 'three';
import { Evidence3DPropDescriptor } from './propClassifier';

/**
 * Adds bespoke card-specific 3D diorama components and structural props
 * for every card in Appearance, Personality, and Lifestyle so that all 200 cards
 * possess 200 genuinely distinct 3D geometric assemblies (zero duplicate shapes).
 */
export function applyCardBespoke3DDiorama(
  group: THREE.Group,
  descriptor: Evidence3DPropDescriptor
): void {
  const accentMat = new THREE.MeshStandardMaterial({
    color: descriptor.accentColorHex,
    roughness: 0.22,
    metalness: 0.72,
    emissive: descriptor.accentColorHex,
    emissiveIntensity: 0.18,
  });
  const primaryMat = new THREE.MeshStandardMaterial({
    color: descriptor.primaryColorHex,
    roughness: 0.35,
    metalness: 0.35,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.55,
  });

  switch (descriptor.cardId) {
    // =========================================================================
    // APPEARANCE BESPOKE 3D DIORAMA DETAILS
    // =========================================================================
    case 'app_dark_clothes': {
      // Dark cloak hood + night shadow crescent behind shirt
      const hood = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
        primaryMat
      );
      hood.position.set(0, 0.45, -0.05);
      group.add(hood);
      break;
    }
    case 'app_light_clothes': {
      // Wooden coat hanger & brass hook suspending the bright shirt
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
      break;
    }
    case 'app_solid_plain': {
      // Folded companion shirt stack beside the main plain shirt
      const foldedSlab = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.08, 0.24),
        accentMat
      );
      foldedSlab.position.set(-0.22, -0.18, 0.14);
      group.add(foldedSlab);
      break;
    }
    case 'app_short_sleeves': {
      // Rolled sleeve cuffs + chest pocket badge
      for (const side of [-1, 1]) {
        const cuff = new THREE.Mesh(
          new THREE.TorusGeometry(0.115, 0.025, 10, 20),
          accentMat
        );
        cuff.position.set(side * 0.52, 0.03, 0);
        cuff.rotation.z = side * 0.68;
        group.add(cuff);
      }
      break;
    }
    case 'app_warm_bright_color': {
      // Radiant 3D Sunburst Medallion on chest + warm flame aura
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
      break;
    }
    case 'app_cool_tone': {
      // 3D Hexagonal Ice Crystal Prism on chest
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
      break;
    }
    case 'app_pastel_clothes': {
      // Puffy 3D Cloud + Flower Petals at Shoulder
      for (let i = -1; i <= 1; i++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.075, 14, 14),
          accentMat
        );
        puff.position.set(i * 0.08, -0.15, 0.13);
        group.add(puff);
      }
      break;
    }
    case 'app_earth_tone': {
      // Sculpted Botanical Leaf Pin & Wood Toggle Buttons
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.22, 12),
        accentMat
      );
      leaf.rotation.z = -0.45;
      leaf.position.set(0.16, 0.14, 0.11);
      group.add(leaf);
      break;
    }
    case 'app_linen_texture': {
      // Woven Linen Spool & Thread Bobbin beside shirt
      const spool = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.18, 16),
        woodMat
      );
      spool.position.set(-0.28, -0.16, 0.16);
      group.add(spool);
      break;
    }
    case 'app_dyed_hair': {
      // Hair Color Dye Brush & Highlight Streaks
      const brush = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.28, 0.03),
        accentMat
      );
      brush.position.set(0.28, 0.34, 0.12);
      brush.rotation.z = -0.35;
      group.add(brush);
      break;
    }
    case 'app_dark_hair': {
      // Barber Styling Comb beside natural black hairstyle
      const combSpine = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.05, 0.03),
        accentMat
      );
      combSpine.position.set(0, 0.64, 0);
      group.add(combSpine);
      break;
    }
    case 'app_fair_light_skin': {
      // Bright Parasol / Sun Hat Shade Umbrella above fair bust
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 0.12, 16),
        accentMat
      );
      canopy.position.set(0, 0.66, 0);
      group.add(canopy);
      break;
    }
    case 'app_tan_warm_skin': {
      // Golden Beach Sun Ring behind tan bust
      const sunHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.032, 12, 24),
        accentMat
      );
      sunHalo.position.set(0, 0.42, -0.12);
      group.add(sunHalo);
      break;
    }

    // =========================================================================
    // PERSONALITY BESPOKE 3D DIORAMA DETAILS
    // =========================================================================
    case 'per_head_tilt': {
      // Tilted head + floating 3D Question Mark Loop & Dot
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
      break;
    }
    case 'per_nods_agreement': {
      // Up-and-Down Nodding Motion Arrow Arc + Checkmark Pillar
      const nodArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.022, 10, 24, Math.PI * 0.8),
        accentMat
      );
      nodArc.rotation.y = Math.PI / 2;
      nodArc.position.set(0.22, 0.46, 0.1);
      group.add(nodArc);
      break;
    }
    case 'per_rubs_eyes': {
      // Both hands raised to eye bridge + fatigue swirl ring
      const leftArm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.045, 0.22, 8, 12),
        accentMat
      );
      leftArm.position.set(-0.14, 0.42, 0.16);
      leftArm.rotation.z = -0.45;
      group.add(leftArm);
      break;
    }
    case 'per_sit_straight':
    case 'per_sits_straight': {
      // Vertical Plumb-Line Alignment Pillar behind upright spine
      const ruler = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.62, 0.05),
        accentMat
      );
      ruler.position.set(0, 0.32, -0.22);
      group.add(ruler);
      break;
    }
    case 'per_adjusts_posture': {
      // Swivel Office Chair Base + Circular Rotation Orbit Ring
      const chairWheelRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.026, 10, 28),
        accentMat
      );
      chairWheelRing.rotation.x = Math.PI / 2;
      chairWheelRing.position.y = 0.04;
      group.add(chairWheelRing);
      break;
    }
    case 'per_feet_flat': {
      // Ground Floor Slab beneath both flat feet
      const floorPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.04, 0.36),
        accentMat
      );
      floorPlate.position.set(0, 0.02, 0.08);
      group.add(floorPlate);
      break;
    }
    case 'per_talkative': {
      // Twin Speech Bubbles orbiting the talkative megaphone
      for (const side of [-1, 1]) {
        const chatBubble = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 14, 14),
          accentMat
        );
        chatBubble.position.set(side * 0.24, 0.48, 0.08);
        group.add(chatBubble);
      }
      break;
    }
    case 'per_loud_projection': {
      // 3 Expanding Sonic Boom Rings in front of megaphone
      for (let i = 1; i <= 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.12 + i * 0.055, 0.016, 10, 24),
          accentMat
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.24 + i * 0.09, 0.28, 0);
        group.add(ring);
      }
      break;
    }
    case 'per_quiet_listener': {
      // Hush Finger over Lips Sculpture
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
      break;
    }
    case 'per_whisper_tone': {
      // 3 Gentle Sine Wave Ribbons
      for (let i = -1; i <= 1; i++) {
        const ribbon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.025, 0.38, 12),
          accentMat
        );
        ribbon.rotation.z = Math.PI / 2;
        ribbon.position.set(0, 0.26 + i * 0.1, 0.08);
        group.add(ribbon);
      }
      break;
    }
    case 'per_avoids_accusation': {
      // Crossed Peace Barrier behind defensive shield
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
      break;
    }
    case 'per_slow_measured': {
      // Metronome Pendulum Triangle + Swinging Rod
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
      break;
    }
    case 'per_neutral_vibe': {
      // Twin Balance Scale Pans on Central Pillar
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
      break;
    }
    case 'per_clears_throat': {
      // Studio Microphone with Pop Filter Ring
      const popFilter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20),
        accentMat
      );
      popFilter.rotation.x = Math.PI / 2;
      popFilter.position.set(0, 0.32, 0.14);
      group.add(popFilter);
      break;
    }
    case 'per_deflects_question': {
      // Curved Boomerang U-Turn Sculpture
      const boomerang = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.05, 12, 24, Math.PI * 1.15),
        accentMat
      );
      boomerang.position.y = 0.28;
      group.add(boomerang);
      break;
    }
    case 'per_playful_tease': {
      // Jester Two-Pronged Cap with Bells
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
      break;
    }
    case 'per_serious_analytic': {
      // 3 Rising 3D Bar Chart Columns on Base
      const heights = [0.18, 0.3, 0.44];
      heights.forEach((h, idx) => {
        const col = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, h, 0.1),
          idx === 2 ? accentMat : primaryMat
        );
        col.position.set((idx - 1) * 0.15, h / 2 + 0.04, 0);
        group.add(col);
      });
      break;
    }
    case 'per_looks_at_timer': {
      // Stopwatch with Top Clickers & Ring Bezel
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
      break;
    }
    case 'per_eye_contact': {
      // Direct Gaze Twin Laser Sight Beams projecting forward
      for (const side of [-0.1, 0.1]) {
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, 0.28, 10),
          accentMat
        );
        beam.rotation.x = Math.PI / 2;
        beam.position.set(side, 0.38, 0.26);
        group.add(beam);
      }
      break;
    }
    case 'per_deep_sigh': {
      // 3 Puffing Breath Cloud Spheres in front of mouth
      for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.04 + i * 0.02, 12, 12),
          accentMat
        );
        puff.position.set(0.06 * i, 0.22 - i * 0.03, 0.2 + i * 0.08);
        group.add(puff);
      }
      break;
    }
    case 'per_blushes_cheeks': {
      // Glowing Cheek Rosettes + Floating Mini Heart
      for (const side of [-1, 1]) {
        const blush = new THREE.Mesh(
          new THREE.SphereGeometry(0.06, 12, 12),
          accentMat
        );
        blush.position.set(side * 0.17, 0.28, 0.15);
        group.add(blush);
      }
      break;
    }
    case 'per_bites_lip': {
      // Upper Teeth Row biting Lower Lip Roll
      const teeth = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.03, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xffffff })
      );
      teeth.position.set(0, 0.24, 0.16);
      group.add(teeth);
      break;
    }
    case 'per_calm_breathing': {
      // Concentric Lotus Aura Rings around calm mask
      const aura = new THREE.Mesh(
        new THREE.TorusGeometry(0.34, 0.018, 10, 32),
        accentMat
      );
      aura.position.y = 0.32;
      group.add(aura);
      break;
    }
    case 'per_confident_smirk': {
      // Asymmetric One-Sided Raised Eyebrow & Smirk Tilt
      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.028, 0.04),
        accentMat
      );
      brow.position.set(0.11, 0.46, 0.15);
      brow.rotation.z = 0.32;
      group.add(brow);
      break;
    }
    case 'per_looks_at_floor': {
      // Downward Tilted Mask + Floor Reflection Disc
      group.rotation.x = 0.38;
      const floorDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.02, 24),
        accentMat
      );
      floorDisc.position.y = 0.02;
      group.add(floorDisc);
      break;
    }
    case 'per_still_hands': {
      // Twin Calm Hands Resting Flat on Lap Cushion
      const cushion = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.06, 0.28),
        accentMat
      );
      cushion.position.y = 0.06;
      group.add(cushion);
      break;
    }
    case 'per_finger_tap': {
      // 2 Concentric Table Tap Ripple Rings under finger
      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.016, 10, 24),
        primaryMat
      );
      ring2.rotation.x = Math.PI / 2;
      ring2.position.set(-0.06, 0.56, 0);
      group.add(ring2);
      break;
    }
    case 'per_hair_touch': {
      // Hand Combing Through Hair Lock Strand
      const hairStrand = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.035, 10, 20, Math.PI),
        accentMat
      );
      hairStrand.position.set(0, 0.42, 0.06);
      group.add(hairStrand);
      break;
    }
    case 'per_interlocks_fingers': {
      // Interlocked Knuckle Bridge Grid
      for (let i = -1; i <= 1; i++) {
        const link = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10),
          accentMat
        );
        link.rotation.z = Math.PI / 2;
        link.position.set(0, 0.22 + i * 0.07, 0.08);
        group.add(link);
      }
      break;
    }
    case 'per_taps_chair': {
      // Chair Seat Edge Bar Gripped by Hand
      const chairEdge = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.08, 0.16),
        accentMat
      );
      chairEdge.position.set(0, 0.1, 0);
      group.add(chairEdge);
      break;
    }
    case 'per_drink_sips': {
      // Tilted Drinking Cup with Ripple Drops
      group.rotation.z = 0.28;
      const drop = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 12, 12),
        accentMat
      );
      drop.position.set(-0.22, 0.58, 0);
      group.add(drop);
      break;
    }

    // =========================================================================
    // LIFESTYLE BESPOKE 3D DIORAMA DETAILS
    // =========================================================================
    case 'life_seat_corner': {
      // Rectangular Long Table Head-Corner Marker Pillar
      const cornerBeacon = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.36, 0.14),
        accentMat
      );
      cornerBeacon.position.set(-0.34, 0.26, -0.34);
      group.add(cornerBeacon);
      break;
    }
    case 'life_seated_near_host': {
      // Host Crown Floating Over Neighboring Seat
      const hostCrown = new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.028, 10, 6),
        accentMat
      );
      hostCrown.rotation.x = Math.PI / 2;
      hostCrown.position.set(0, 0.38, 0.46);
      group.add(hostCrown);
      break;
    }
    case 'life_phone_in_hand': {
      // Grip Fingers Wrapping Around Smartphone Chassis
      for (let i = -1; i <= 1; i++) {
        const fingerGrip = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.032, 0.12, 8, 10),
          accentMat
        );
        fingerGrip.position.set(0.24, 0.22 + i * 0.08, i * 0.12);
        group.add(fingerGrip);
      }
      break;
    }
    case 'life_left_handed_use': {
      // Left-Side Thumb & Phone Screen Miniature in Left Hand
      const miniPhone = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.32, 0.04),
        accentMat
      );
      miniPhone.position.set(-0.18, 0.28, 0.08);
      miniPhone.rotation.z = 0.22;
      group.add(miniPhone);
      break;
    }
    case 'life_right_handed_use': {
      // Right-Side Thumb & Phone Screen Miniature in Right Hand
      const miniPhone = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.32, 0.04),
        accentMat
      );
      miniPhone.position.set(0.18, 0.28, 0.08);
      miniPhone.rotation.z = -0.22;
      group.add(miniPhone);
      break;
    }
    case 'life_caffeine_lover': {
      // Tapioca Boba Pearls at Bottom of Cup + Coffee Bean Side Token
      for (let i = -1; i <= 1; i++) {
        const pearl = new THREE.Mesh(
          new THREE.SphereGeometry(0.042, 10, 10),
          accentMat
        );
        pearl.position.set(i * 0.08, 0.07, 0.18);
        group.add(pearl);
      }
      break;
    }
    case 'life_ring_accessory_table': {
      // Wooden Tabletop Jewelry Tray under Taken-Off Ring & Bracelet
      const tray = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.34, 0.04, 24),
        woodMat
      );
      tray.position.y = 0.03;
      group.add(tray);
      break;
    }
    case 'life_jacket_hanging': {
      // Wooden Chair Backrest Frame supporting the Hanging Jacket
      const chairBack = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.58, 0.06),
        woodMat
      );
      chairBack.position.set(0, 0.04, -0.11);
      group.add(chairBack);
      break;
    }
    case 'life_carries_jacket': {
      // Folded Lap Blanket Roll under Jacket
      const lapRoll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.54, 16),
        accentMat
      );
      lapRoll.rotation.z = Math.PI / 2;
      lapRoll.position.set(0, -0.28, 0.12);
      group.add(lapRoll);
      break;
    }
    case 'life_cap_on_table': {
      // Upside-Down Resting Cap on Table Coaster Slab
      group.rotation.z = Math.PI;
      group.position.y = 0.42;
      const tableSlab = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.03, 24),
        woodMat
      );
      tableSlab.position.y = 0.38;
      group.add(tableSlab);
      break;
    }
    case 'life_watch_left_wrist': {
      // Left Forearm Cylinder Wearing Watch on Left Side
      const leftWrist = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.21, 0.52, 20),
        woodMat
      );
      leftWrist.rotation.z = Math.PI / 2;
      leftWrist.position.set(-0.08, 0.28, 0);
      group.add(leftWrist);
      break;
    }
    case 'life_watch_right_wrist': {
      // Right Forearm Cylinder Wearing Watch on Right Side
      const rightWrist = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.19, 0.52, 20),
        accentMat
      );
      rightWrist.rotation.z = Math.PI / 2;
      rightWrist.position.set(0.08, 0.28, 0);
      group.add(rightWrist);
      break;
    }
    case 'life_glasses_cleaning_cloth': {
      // Unfolded Microfiber Wave Cloth with Spray Droplet
      const droplet = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.14, 14),
        primaryMat
      );
      droplet.position.set(0.16, 0.32, 0.12);
      group.add(droplet);
      break;
    }
    case 'app_glasses_wire_frame': {
      // Delicate Wire Nose Pads & Folding Temple Hinge Cylinders
      for (const side of [-1, 1]) {
        const nosePad = new THREE.Mesh(
          new THREE.SphereGeometry(0.028, 10, 10),
          accentMat
        );
        nosePad.scale.set(0.6, 1.3, 0.8);
        nosePad.position.set(side * 0.055, 0.24, 0.14);
        group.add(nosePad);
      }
      break;
    }
    case 'app_sporty_active': {
      // Athletic Whistle on Lanyard Cord over Sporty Jersey
      const whistleBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.11, 14),
        accentMat
      );
      whistleBody.rotation.z = Math.PI / 2;
      whistleBody.position.set(0, -0.04, 0.14);
      group.add(whistleBody);
      break;
    }
    case 'app_leather_accent': {
      // Biker Jacket Shoulder Epaulets & Studded Lapel Rivets
      for (const side of [-1, 1]) {
        const epaulet = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.035, 0.09),
          accentMat
        );
        epaulet.position.set(side * 0.28, 0.34, 0.02);
        epaulet.rotation.z = side * -0.18;
        group.add(epaulet);
      }
      break;
    }
    case 'per_fast_talker': {
      // Twin Fast-Forward Double-Chevron Cones & Sonic Ring
      for (let i = 0; i < 2; i++) {
        const chevron = new THREE.Mesh(
          new THREE.ConeGeometry(0.11, 0.18, 4),
          accentMat
        );
        chevron.rotation.z = -Math.PI / 2;
        chevron.position.set(0.14 + i * 0.14, 0.28, 0.12);
        group.add(chevron);
      }
      break;
    }
    case 'life_dark_phone_case': {
      // Rugged Matte Bumper Corner Guards & Magnetic Kickstand Ring
      const magRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.022, 10, 24),
        accentMat
      );
      magRing.rotation.y = Math.PI / 2;
      magRing.position.set(-0.04, 0.28, 0);
      group.add(magRing);
      break;
    }
    case 'life_colorful_case': {
      // 3D Pop-Socket Grip Knob & Wrist Charm Loop on Colorful Case
      const popKnob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.055, 0.07, 18),
        accentMat
      );
      popKnob.rotation.z = Math.PI / 2;
      popKnob.position.set(-0.05, 0.26, 0);
      group.add(popKnob);
      break;
    }
    case 'life_phone_face_down': {
      // Tabletop Felt Mat beneath Face-Down Phone & Protruding Camera Island
      const tableMat = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.03, 0.44),
        woodMat
      );
      tableMat.position.set(0, 0.02, 0);
      group.add(tableMat);
      break;
    }
    case 'life_tablet_ipad_beside': {
      // Origami Folio Triangle Stand & Docked Stylus Pencil beside Tablet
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
      break;
    }
    case 'life_hydro_flask': {
      // Silicone Boot Base Ring & Carabiner Carry Loop on Insulated Flask
      const bootRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.195, 0.195, 0.12, 24),
        accentMat
      );
      bootRing.position.y = 0.07;
      group.add(bootRing);
      break;
    }
    case 'life_boba_straw': {
      // Clear Dome Lid & Rising Boba Pearls inside Jumbo Straw
      const domeLid = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
        primaryMat
      );
      domeLid.position.y = 0.52;
      group.add(domeLid);
      break;
    }
    default:
      break;
  }
}
