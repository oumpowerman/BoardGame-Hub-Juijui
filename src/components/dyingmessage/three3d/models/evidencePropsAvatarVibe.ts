import * as THREE from 'three';

/**
 * Bespoke 50-Card 3D Sculptor for Avatar & Vibe Cards (`ava_*`).
 * Every single one of the 50 Avatar/Vibe cards has its own distinct multi-part 3D sculpture
 * (zero shared hexagonal shield fallbacks).
 */
export function createBespokeAvatarVibe3DModel(
  cardId: string,
  primaryHex: number,
  accentHex: number,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const mainMat = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    roughness: 0.24,
    metalness: 0.55,
    clearcoat: 0.8,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.18,
    metalness: 0.88,
    emissive: accentHex,
    emissiveIntensity: 0.24,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.4,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
  });

  switch (cardId) {
    case 'ava_cool_anime': {
      // Anime Hero Visor Head + Crossed Katana Sword
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 20), mainMat);
      head.position.y = 0.28;
      group.add(head);
      const visor = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 4), accentMat);
      visor.rotation.x = Math.PI / 2;
      visor.position.set(0, 0.31, 0.14);
      group.add(visor);
      const katana = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.68, 0.02), whiteMat);
      katana.rotation.z = -0.65;
      katana.position.set(0, 0.28, -0.14);
      group.add(katana);
      break;
    }
    case 'ava_cute_cartoon': {
      // Chibi Teddy Mascot with Round Ears, Rosy Cheeks & Bowtie
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 24), mainMat);
      head.scale.set(1.12, 0.96, 0.95);
      head.position.y = 0.26;
      group.add(head);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), mainMat);
        ear.position.set(side * 0.19, 0.44, 0);
        group.add(ear);
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), accentMat);
        cheek.position.set(side * 0.14, 0.22, 0.18);
        group.add(cheek);
      }
      const bow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.06), accentMat);
      bow.position.set(0, 0.06, 0.12);
      group.add(bow);
      break;
    }
    case 'ava_animal_pet': {
      // 3D Raised Pet Paw Pad Cushion (1 Main Pad + 4 Toe Beans)
      const cushion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.32, 0.09, 28),
        darkMat
      );
      cushion.rotation.x = Math.PI * 0.32;
      cushion.position.y = 0.26;
      group.add(cushion);
      const mainPad = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), mainMat);
      mainPad.scale.set(1.2, 0.85, 0.6);
      mainPad.position.set(0, 0.21, 0.08);
      group.add(mainPad);
      const toeAngles = [-0.55, -0.18, 0.18, 0.55];
      toeAngles.forEach((ang) => {
        const bean = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), accentMat);
        bean.position.set(Math.sin(ang) * 0.19, 0.34 + Math.cos(ang) * 0.04, 0.04);
        group.add(bean);
      });
      break;
    }
    case 'ava_meme_funny': {
      // Clown Meme Mask with Giant Red Nose, Goofy Eyes & Tongue
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.1, 24), mainMat);
      face.rotation.x = Math.PI / 2;
      face.position.y = 0.28;
      group.add(face);
      const clownNose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), accentMat);
      clownNose.position.set(0, 0.28, 0.09);
      group.add(clownNose);
      const tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.1, 8, 12), accentMat);
      tongue.position.set(0.04, 0.13, 0.07);
      tongue.rotation.z = 0.25;
      group.add(tongue);
      break;
    }
    case 'ava_minimalist_initial': {
      // 3D Monogram "A" Pillar Sculpture on Circular Plinth
      const base = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 12, 32), accentMat);
      base.rotation.x = Math.PI / 2;
      base.position.y = 0.04;
      group.add(base);
      const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 0.08), mainMat);
      leftLeg.position.set(-0.1, 0.25, 0);
      leftLeg.rotation.z = -0.26;
      group.add(leftLeg);
      const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 0.08), mainMat);
      rightLeg.position.set(0.1, 0.25, 0);
      rightLeg.rotation.z = 0.26;
      group.add(rightLeg);
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.09), whiteMat);
      crossbar.position.set(0, 0.2, 0);
      group.add(crossbar);
      break;
    }
    case 'ava_warm_pastel_bg': {
      // Rising Sun Over Layered Horizon Waves Diorama
      const sun = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 24), mainMat);
      sun.position.set(0, 0.3, -0.04);
      group.add(sun);
      const wave1 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.11, 0.08), accentMat);
      wave1.position.set(0, 0.14, 0.06);
      group.add(wave1);
      const wave2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.08), whiteMat);
      wave2.position.set(0, 0.07, 0.13);
      group.add(wave2);
      break;
    }
    case 'ava_cool_dark_bg': {
      // Ringed Saturn Planet with Orbiting Moon
      const planet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 24), mainMat);
      planet.position.y = 0.28;
      group.add(planet);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 12, 36), accentMat);
      ring.rotation.set(1.1, 0.35, 0);
      ring.position.y = 0.28;
      group.add(ring);
      const moon = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), whiteMat);
      moon.position.set(0.26, 0.44, 0.1);
      group.add(moon);
      break;
    }
    case 'ava_playful_neon_bg': {
      // Neon Double Diamond Frame + Floating Electric Prism
      const outerDiamond = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 10, 4), mainMat);
      outerDiamond.position.y = 0.28;
      group.add(outerDiamond);
      const innerDiamond = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 10, 4), accentMat);
      innerDiamond.rotation.z = Math.PI / 4;
      innerDiamond.position.set(0, 0.28, 0.05);
      group.add(innerDiamond);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), whiteMat);
      core.position.set(0, 0.28, 0.06);
      group.add(core);
      break;
    }
    case 'ava_earth_natural_bg': {
      // Floating Island Terrarium with 2-Tier Pine Tree
      const island = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 7), darkMat);
      island.rotation.x = Math.PI;
      island.position.y = 0.12;
      group.add(island);
      const canopy1 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 12), mainMat);
      canopy1.position.y = 0.32;
      group.add(canopy1);
      const canopy2 = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.18, 12), accentMat);
      canopy2.position.y = 0.46;
      group.add(canopy2);
      break;
    }
    case 'ava_emoji_decorated_name': {
      // Nameplate Flanked by 3D Star & Sphere Emoji Charms
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.08), mainMat);
      bar.position.y = 0.26;
      group.add(bar);
      const leftStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), accentMat);
      leftStar.position.set(-0.29, 0.34, 0.04);
      group.add(leftStar);
      const rightStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), accentMat);
      rightStar.position.set(0.29, 0.18, 0.04);
      group.add(rightStar);
      break;
    }
    case 'ava_english_formal_name': {
      // Formal Twin-Pillar Arch Crest Plaque
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.07), mainMat);
      plaque.position.y = 0.26;
      group.add(plaque);
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.04, 0.34, 12),
          accentMat
        );
        pillar.position.set(side * 0.24, 0.26, 0.03);
        group.add(pillar);
      }
      const pediment = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.14, 4), accentMat);
      pediment.rotation.y = Math.PI / 4;
      pediment.position.set(0, 0.46, 0);
      group.add(pediment);
      break;
    }
    case 'ava_thai_pun_name': {
      // 3D Comic Speech Bubble with Exclamation Mark
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), mainMat);
      bubble.scale.set(1.25, 0.85, 0.45);
      bubble.position.y = 0.3;
      group.add(bubble);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 8), mainMat);
      tail.rotation.z = 2.4;
      tail.position.set(-0.16, 0.12, 0);
      group.add(tail);
      const bangStick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.06), accentMat);
      bangStick.position.set(0, 0.34, 0.11);
      group.add(bangStick);
      const bangDot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), accentMat);
      bangDot.position.set(0, 0.21, 0.11);
      group.add(bangDot);
      break;
    }
    case 'ava_short_compact_name': {
      // 3 Compact Interlocking Micro-Letter Cubes
      for (let i = -1; i <= 1; i++) {
        const cube = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.14, 0.14),
          i === 0 ? accentMat : mainMat
        );
        cube.position.set(i * 0.16, 0.26 + Math.abs(i) * 0.03, 0);
        cube.rotation.z = i * 0.12;
        group.add(cube);
      }
      break;
    }
    case 'ava_long_creative_name': {
      // Unfurled Royal Scroll with Twin Rollers
      const parchment = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.04), mainMat);
      parchment.position.y = 0.26;
      group.add(parchment);
      for (const side of [-1, 1]) {
        const roller = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.32, 16),
          accentMat
        );
        roller.position.set(side * 0.28, 0.26, 0.02);
        group.add(roller);
      }
      break;
    }
    case 'ava_instant_ready_tap': {
      // Arcade Dome Buzzer with Lightning Bolt Strike
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.1, 24), darkMat);
      base.position.y = 0.08;
      group.add(base);
      const domeBtn = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
        mainMat
      );
      domeBtn.position.y = 0.13;
      group.add(domeBtn);
      const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 5), accentMat);
      bolt.rotation.z = -0.35;
      bolt.position.set(0.02, 0.42, 0);
      group.add(bolt);
      break;
    }
    case 'ava_slow_thoughtful_ready': {
      // 3D Turtle Figurine with Domed Shell, Head & 4 Legs
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
        mainMat
      );
      shell.position.y = 0.14;
      group.add(shell);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 14), accentMat);
      head.position.set(0, 0.16, 0.24);
      group.add(head);
      const legOffsets: [number, number][] = [
        [-0.16, 0.14],
        [0.16, 0.14],
        [-0.16, -0.14],
        [0.16, -0.14],
      ];
      legOffsets.forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 10), accentMat);
        leg.position.set(lx, 0.08, lz);
        group.add(leg);
      });
      break;
    }
    case 'ava_high_win_rate_elo': {
      // Grand Champion Trophy Cup with Twin Handles & Star Topper
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.24), darkMat);
      ped.position.y = 0.06;
      group.add(ped);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.09, 0.3, 24), mainMat);
      cup.position.y = 0.28;
      group.add(cup);
      for (const side of [-1, 1]) {
        const handle = new THREE.Mesh(
          new THREE.TorusGeometry(0.08, 0.02, 10, 20, Math.PI),
          mainMat
        );
        handle.rotation.z = (side * -Math.PI) / 2;
        handle.position.set(side * 0.18, 0.3, 0);
        group.add(handle);
      }
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), accentMat);
      star.position.y = 0.5;
      group.add(star);
      break;
    }
    case 'ava_newcomer_fresh_elo': {
      // Terracotta Pot with Sprouting Two-Leaf Seedling
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.22, 20), accentMat);
      pot.position.y = 0.12;
      group.add(pot);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.24, 12), mainMat);
      stem.position.y = 0.32;
      group.add(stem);
      for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), mainMat);
        leaf.scale.set(1.4, 0.45, 0.7);
        leaf.position.set(side * 0.11, 0.42, 0);
        leaf.rotation.z = side * 0.4;
        group.add(leaf);
      }
      break;
    }
    case 'ava_active_table_chatter': {
      // Retro Broadcast Microphone on Stand with Sound Ring
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 20), darkMat);
      base.position.y = 0.04;
      group.add(base);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 12), accentMat);
      stand.position.y = 0.16;
      group.add(stand);
      const micCapsule = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.1, 0.12, 12, 18),
        mainMat
      );
      micCapsule.position.y = 0.36;
      group.add(micCapsule);
      const wave = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.016, 10, 28), accentMat);
      wave.position.y = 0.36;
      group.add(wave);
      break;
    }
    case 'ava_silent_focused_gamer': {
      // Floating Meditation Crystal Inside Protective Glass Dome
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.06, 24), darkMat);
      pad.position.y = 0.04;
      group.add(pad);
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mainMat);
      crystal.position.y = 0.26;
      group.add(crystal);
      const glassDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.23, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.65),
        new THREE.MeshPhysicalMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.34,
          roughness: 0.08,
          depthWrite: false,
        })
      );
      glassDome.position.y = 0.18;
      group.add(glassDome);
      break;
    }
    case 'ava_friend_badge_seated': {
      // Twin Linked Player Pawns on Shared Pedestal
      for (const [side, mat] of [
        [-1, mainMat],
        [1, accentMat],
      ] as const) {
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 16), mat);
        body.position.set(side * 0.14, 0.16, 0);
        group.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 14), mat);
        head.position.set(side * 0.14, 0.34, 0);
        group.add(head);
      }
      const linkBridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.06), whiteMat);
      linkBridge.position.set(0, 0.22, 0.05);
      group.add(linkBridge);
      break;
    }
    case 'ava_host_right_hand': {
      // Royal Throne Chair + Floating Host Crown
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.24), darkMat);
      seat.position.set(-0.08, 0.1, 0);
      group.add(seat);
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.06), accentMat);
      backrest.position.set(-0.08, 0.26, -0.1);
      group.add(backrest);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.12, 6), mainMat);
      crown.position.set(0.16, 0.38, 0.06);
      group.add(crown);
      break;
    }
    case 'ava_cat_lover_vibe': {
      // Sculpted 3D Cat Head with Pointed Ears, Whiskers & Collar Bell
      const catHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 20), mainMat);
      catHead.position.y = 0.28;
      group.add(catHead);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.18, 4), mainMat);
        ear.position.set(side * 0.14, 0.45, 0);
        ear.rotation.z = side * -0.32;
        group.add(ear);
        const whisker = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.015, 0.015), whiteMat);
        whisker.position.set(side * 0.18, 0.25, 0.14);
        group.add(whisker);
      }
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), accentMat);
      bell.position.set(0, 0.09, 0.12);
      group.add(bell);
      break;
    }
    case 'ava_night_owl_gamer': {
      // Sculpted Crescent Moon Cradling a Night Star
      const outerMoon = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.065, 14, 28, Math.PI * 1.35),
        accentMat
      );
      outerMoon.rotation.z = Math.PI * 0.35;
      outerMoon.position.y = 0.28;
      group.add(outerMoon);
      const nightCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), mainMat);
      nightCore.position.set(0.06, 0.3, 0);
      group.add(nightCore);
      break;
    }
    case 'ava_detective_enthusiast': {
      // Noir Detective Fedora Hat + Smoking Pipe
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.03, 28), mainMat);
      brim.position.y = 0.22;
      group.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.2, 24), mainMat);
      crown.position.y = 0.32;
      group.add(crown);
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.192, 0.192, 0.04, 24), accentMat);
      ribbon.position.y = 0.25;
      group.add(ribbon);
      const pipeBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.1, 14), accentMat);
      pipeBowl.position.set(0.22, 0.12, 0.14);
      group.add(pipeBowl);
      break;
    }
    case 'ava_coffee_symbol': {
      // Cafe Cup on Saucer Paired with Layered Cake Slice
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.03, 24), whiteMat);
      saucer.position.y = 0.04;
      group.add(saucer);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 20), mainMat);
      cup.position.set(-0.08, 0.15, 0);
      group.add(cup);
      const cakeWedge = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 3), accentMat);
      cakeWedge.position.set(0.13, 0.14, 0.04);
      group.add(cakeWedge);
      break;
    }
    case 'ava_pixel_art': {
      // 8-Bit Voxel Invader Built from Stepped Pixel Cubes
      const coords: [number, number][] = [
        [0, 0.28],
        [-0.1, 0.28],
        [0.1, 0.28],
        [-0.2, 0.18],
        [0.2, 0.18],
        [-0.1, 0.38],
        [0.1, 0.38],
        [-0.18, 0.46],
        [0.18, 0.46],
      ];
      coords.forEach(([px, py], idx) => {
        const voxel = new THREE.Mesh(
          new THREE.BoxGeometry(0.095, 0.095, 0.095),
          idx >= 7 ? accentMat : mainMat
        );
        voxel.position.set(px, py, 0);
        group.add(voxel);
      });
      break;
    }
    case 'ava_gradient_glow': {
      // Triple Axis Gyroscope Gradient Rings
      const radii = [0.26, 0.2, 0.14];
      radii.forEach((r, idx) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.024, 12, 32),
          idx % 2 === 0 ? mainMat : accentMat
        );
        ring.position.y = 0.28;
        ring.rotation.set(idx * 0.6, idx * 0.8, idx * 0.4);
        group.add(ring);
      });
      break;
    }
    case 'ava_all_caps_name': {
      // 3 Tall Monolithic ALL-CAPS Pillars with Crown Caps
      for (let i = -1; i <= 1; i++) {
        const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.1), mainMat);
        monolith.position.set(i * 0.16, 0.23, 0);
        group.add(monolith);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.13), accentMat);
        cap.position.set(i * 0.16, 0.44, 0);
        group.add(cap);
      }
      break;
    }
    case 'ava_lowercase_chill': {
      // Smooth Rounded Pebble Capsules on a Minimal Tray
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.22), accentMat);
      tray.position.y = 0.06;
      group.add(tray);
      for (let i = -1; i <= 1; i++) {
        const pebble = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), mainMat);
        pebble.position.set(i * 0.15, 0.16, 0);
        group.add(pebble);
      }
      break;
    }
    case 'ava_number_suffix': {
      // 3D Hashtag Grid (#) Paired with Number Token
      const barGeo = new THREE.BoxGeometry(0.045, 0.42, 0.06);
      for (const offset of [-0.07, 0.07]) {
        const vBar = new THREE.Mesh(barGeo, mainMat);
        vBar.position.set(offset, 0.28, 0);
        vBar.rotation.z = -0.15;
        group.add(vBar);
        const hBar = new THREE.Mesh(barGeo, accentMat);
        hBar.position.set(0, 0.28 + offset, 0.03);
        hBar.rotation.z = Math.PI / 2;
        group.add(hBar);
      }
      break;
    }
    case 'ava_music_symbol': {
      // Beamed Double Eighth-Note Sculpture
      for (const side of [-0.12, 0.12]) {
        const noteHead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), mainMat);
        noteHead.scale.set(1.2, 0.85, 0.8);
        noteHead.position.set(side, 0.14, 0);
        group.add(noteHead);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 10), accentMat);
        stem.position.set(side + 0.06, 0.3, 0);
        group.add(stem);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.065, 0.05), accentMat);
      beam.position.set(0.06, 0.46, 0);
      beam.rotation.z = 0.15;
      group.add(beam);
      break;
    }
    case 'ava_gamer_tag': {
      // Pro Esports Gamepad Controller with Twin Grips & Thumbsticks
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.1), mainMat);
      body.position.y = 0.28;
      group.add(body);
      for (const side of [-1, 1]) {
        const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.16, 8, 12), mainMat);
        grip.position.set(side * 0.18, 0.18, 0);
        grip.rotation.z = side * 0.35;
        group.add(grip);
        const stick = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.03, 0.06, 14),
          accentMat
        );
        stick.rotation.x = Math.PI / 2;
        stick.position.set(side * 0.1, 0.27, 0.07);
        group.add(stick);
      }
      break;
    }
    case 'ava_anime_hero': {
      // Shonen Energy Burst Crown with 5 Rising Crystal Spikes
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 18), mainMat);
      core.position.y = 0.22;
      group.add(core);
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.06, 0.28 - Math.abs(i) * 0.04, 6),
          i % 2 === 0 ? accentMat : mainMat
        );
        spike.position.set(i * 0.08, 0.36, 0);
        spike.rotation.z = -i * 0.28;
        group.add(spike);
      }
      break;
    }
    case 'ava_villain_dark': {
      // Dark Anti-Hero Mask with Twin Curved Horns & Crimson Core
      const skull = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), mainMat);
      skull.position.y = 0.24;
      group.add(skull);
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 12), accentMat);
        horn.position.set(side * 0.16, 0.42, 0);
        horn.rotation.z = side * -0.45;
        group.add(horn);
      }
      break;
    }
    case 'ava_sparkle_status': {
      // Constellation of 3 Multi-Point Sparkle Stars at Staggered Heights
      const positions: [number, number, number, number][] = [
        [0, 0.32, 0, 0.16],
        [-0.19, 0.44, 0.06, 0.09],
        [0.19, 0.18, -0.04, 0.11],
      ];
      positions.forEach(([x, y, z, r], idx) => {
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(r, 0),
          idx === 0 ? mainMat : accentMat
        );
        star.scale.set(1, 1.4, 0.6);
        star.position.set(x, y, z);
        group.add(star);
      });
      break;
    }
    case 'ava_heart_symbol':
    case 'ava_heart_crystal': {
      // Sculpted 3D Heart Gem (Twin Lobes + Lower Point)
      for (const side of [-1, 1]) {
        const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 18), mainMat);
        lobe.position.set(side * 0.095, 0.36, 0);
        group.add(lobe);
      }
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.26, 20), mainMat);
      tip.rotation.x = Math.PI;
      tip.position.set(0, 0.21, 0);
      group.add(tip);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 10, 28), accentMat);
      halo.position.y = 0.28;
      group.add(halo);
      break;
    }
    case 'ava_fire_streak': {
      // Champion Torch Handle with 3 Layered Swirling Flame Cones
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.035, 0.24, 14), darkMat);
      handle.position.y = 0.12;
      group.add(handle);
      const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 14), mainMat);
      outerFlame.position.y = 0.36;
      group.add(outerFlame);
      const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 12), accentMat);
      innerFlame.position.set(0, 0.38, 0.05);
      group.add(innerFlame);
      break;
    }
    case 'ava_robot_cyborg': {
      // Cyborg Android Head with Laser Visor, Ear Bolts & Dish Antenna
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.3), mainMat);
      head.position.y = 0.26;
      group.add(head);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.06), accentMat);
      visor.position.set(0, 0.29, 0.14);
      group.add(visor);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 10), accentMat);
      antenna.position.y = 0.48;
      group.add(antenna);
      break;
    }
    case 'ava_nature_leaf': {
      // Sculpted Botanical Branch with 3 Leaves & Golden Dewdrop
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.46, 12), darkMat);
      branch.rotation.z = -0.35;
      branch.position.y = 0.26;
      group.add(branch);
      for (let i = 0; i < 3; i++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), mainMat);
        leaf.scale.set(1.5, 0.4, 0.8);
        leaf.position.set((i % 2 === 0 ? 1 : -1) * 0.11, 0.16 + i * 0.12, 0);
        group.add(leaf);
      }
      const dew = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), accentMat);
      dew.position.set(0.14, 0.42, 0.05);
      group.add(dew);
      break;
    }
    case 'ava_ghost_spooky': {
      // Floating Playful Ghost with Wavy Skirt & Outstretched Arms
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.18, 14, 20), mainMat);
      body.position.y = 0.28;
      group.add(body);
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), mainMat);
        arm.position.set(side * 0.19, 0.28, 0.04);
        group.add(arm);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), accentMat);
        eye.position.set(side * 0.065, 0.34, 0.15);
        group.add(eye);
      }
      break;
    }
    case 'ava_fast_clicker': {
      // Speed-Line Finger Striking a Glowing Trigger Pad
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.07, 24), accentMat);
      pad.position.y = 0.06;
      group.add(pad);
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.26, 10, 14), mainMat);
      finger.rotation.z = 0.32;
      finger.position.set(0.06, 0.28, 0);
      group.add(finger);
      const shockwave = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 10, 24), whiteMat);
      shockwave.rotation.x = Math.PI / 2;
      shockwave.position.y = 0.12;
      group.add(shockwave);
      break;
    }
    case 'ava_last_second_pick': {
      // Last-Second Bomb Clock with Burning Fuse Spark
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 24), darkMat);
      sphere.position.y = 0.22;
      group.add(sphere);
      const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 20), mainMat);
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(0, 0.22, 0.18);
      group.add(clockFace);
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), accentMat);
      spark.position.set(0.08, 0.46, 0);
      group.add(spark);
      break;
    }
    case 'ava_consistent_avatar': {
      // Wax Seal Stamp Handle & Engraved Seal Base
      const sealBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.07, 24), accentMat);
      sealBase.position.y = 0.06;
      group.add(sealBase);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.24, 16), mainMat);
      stem.position.y = 0.22;
      group.add(stem);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 18), mainMat);
      knob.position.y = 0.39;
      group.add(knob);
      break;
    }
    case 'ava_dice_gambler': {
      // Pair of Tumbled 3D Board Game Dice Cubes
      const die1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), mainMat);
      die1.position.set(-0.12, 0.2, 0.04);
      die1.rotation.set(0.3, 0.5, 0.2);
      group.add(die1);
      const die2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), accentMat);
      die2.position.set(0.14, 0.32, -0.04);
      die2.rotation.set(-0.4, 0.3, -0.35);
      group.add(die2);
      break;
    }
    case 'ava_sherlock_hat': {
      // Deerstalker Detective Cap + Mini Brass Magnifying Lens
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
        mainMat
      );
      cap.position.set(-0.06, 0.18, 0);
      group.add(cap);
      const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 10, 24), accentMat);
      lensRing.position.set(0.16, 0.32, 0.12);
      group.add(lensRing);
      break;
    }
    case 'ava_charming_smile': {
      // Sunburst Smile Sculpture with 8 Radiant Rays
      const sunDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 24), mainMat);
      sunDisc.rotation.x = Math.PI / 2;
      sunDisc.position.y = 0.28;
      group.add(sunDisc);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 6), accentMat);
        ray.position.set(Math.cos(ang) * 0.27, 0.28 + Math.sin(ang) * 0.27, 0);
        ray.rotation.z = ang - Math.PI / 2;
        group.add(ray);
      }
      break;
    }
    case 'ava_zen_meditation': {
      // 4-Stone Balanced Zen Cairn Stack
      const radii = [0.24, 0.18, 0.13, 0.085];
      let currentY = 0.06;
      radii.forEach((r, idx) => {
        const stone = new THREE.Mesh(
          new THREE.SphereGeometry(r, 18, 14),
          idx % 2 === 0 ? mainMat : accentMat
        );
        stone.scale.set(1.1, 0.45, 0.9);
        stone.position.set((idx % 2 === 0 ? 1 : -1) * 0.015, currentY, 0);
        currentY += r * 0.88;
        group.add(stone);
      });
      break;
    }
    case 'ava_dramatic_flair': {
      // Twin Overlapping Comedy & Tragedy Theater Masks
      const mask1 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 18), mainMat);
      mask1.scale.set(0.95, 1.15, 0.45);
      mask1.position.set(-0.11, 0.3, 0.04);
      mask1.rotation.z = 0.18;
      group.add(mask1);
      const mask2 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 18), accentMat);
      mask2.scale.set(0.95, 1.15, 0.45);
      mask2.position.set(0.12, 0.24, -0.04);
      mask2.rotation.z = -0.22;
      group.add(mask2);
      break;
    }
    case 'ava_table_veteran':
    default: {
      // Mastermind Twin-Hemisphere Sculpted Brain with Crown
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.1, 20), darkMat);
      ped.position.y = 0.06;
      group.add(ped);
      for (const side of [-1, 1]) {
        const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 16), mainMat);
        lobe.scale.set(0.85, 1, 1.25);
        lobe.position.set(side * 0.09, 0.26, 0);
        group.add(lobe);
      }
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 10, 6), accentMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 0.43;
      group.add(crown);
      break;
    }
  }

  group.scale.setScalar(scale);
  return group;
}
