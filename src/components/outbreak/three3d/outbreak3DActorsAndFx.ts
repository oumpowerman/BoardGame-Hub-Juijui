import * as THREE from 'three';
import { OutbreakCharacterId } from '../../../data/outbreakData';
import { createThreatBadgeTexture } from './outbreak3DTextures';

const CHARACTER_COLORS: Record<
  OutbreakCharacterId,
  { coat: number; accent: number; headGear: 'cap' | 'helmet' | 'visor' | 'beret' | 'none' }
> = {
  local_student: { coat: 0x3b82f6, accent: 0xfacc15, headGear: 'cap' },
  night_guard: { coat: 0x1e3a8a, accent: 0x38bdf8, headGear: 'cap' },
  athlete: { coat: 0xef4444, accent: 0xf8fafc, headGear: 'visor' },
  nurse: { coat: 0x10b981, accent: 0xf8fafc, headGear: 'none' },
  livestreamer: { coat: 0xa855f7, accent: 0x22d3ee, headGear: 'visor' },
  mechanic: { coat: 0xf59e0b, accent: 0x475569, headGear: 'helmet' },
  rich_kid: { coat: 0xeab308, accent: 0x1e293b, headGear: 'none' },
  veteran: { coat: 0x4d7c0f, accent: 0xf97316, headGear: 'beret' },
};

export function createSurvivorMiniature(opts: {
  characterId: OutbreakCharacterId;
  isActiveTurn: boolean;
  bittenThisRound: boolean;
}): THREE.Group {
  const palette = CHARACTER_COLORS[opts.characterId];
  const g = new THREE.Group();

  // Beveled tactical pawn base
  const baseMat = new THREE.MeshStandardMaterial({
    color: opts.isActiveTurn ? 0xf59e0b : 0x1e293b,
    roughness: 0.35,
    metalness: 0.65,
    emissive: opts.isActiveTurn ? 0xf59e0b : opts.bittenThisRound ? 0xef4444 : 0x000000,
    emissiveIntensity: opts.isActiveTurn ? 0.65 : opts.bittenThisRound ? 0.45 : 0,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.17, 0.055, 16), baseMat);
  base.position.y = 0.028;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Colored role ring around base
  const ringMat = new THREE.MeshStandardMaterial({
    color: palette.coat,
    roughness: 0.3,
    metalness: 0.3,
    emissive: palette.coat,
    emissiveIntensity: opts.isActiveTurn ? 0.9 : 0.3,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.016, 8, 20), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.058;
  g.add(ring);

  // Legs
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.82, metalness: 0.05 });
  for (const lx of [-0.036, 0.036]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.14, 8), pantsMat);
    leg.position.set(lx, 0.12, 0);
    leg.castShadow = true;
    g.add(leg);
  }

  // Torso jacket
  const coatMat = new THREE.MeshStandardMaterial({
    color: palette.coat,
    roughness: 0.62,
    metalness: 0.08,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.18, 10), coatMat);
  torso.position.y = 0.27;
  torso.castShadow = true;
  g.add(torso);

  // Backpack / Role gear on back
  const gearMat = new THREE.MeshStandardMaterial({
    color: palette.accent,
    roughness: 0.48,
    metalness: 0.28,
  });
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.065), gearMat);
  pack.position.set(0, 0.28, -0.085);
  pack.castShadow = true;
  g.add(pack);

  // Head
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.72, metalness: 0.02 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), skinMat);
  head.position.y = 0.43;
  head.castShadow = true;
  g.add(head);

  // Distinct role headgear
  if (palette.headGear === 'helmet') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.076, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      gearMat
    );
    helmet.position.y = 0.445;
    g.add(helmet);
  } else if (palette.headGear === 'cap' || palette.headGear === 'visor') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.036, 10), coatMat);
    cap.position.y = 0.485;
    g.add(cap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.07), gearMat);
    brim.position.set(0, 0.47, 0.065);
    g.add(brim);
  } else if (palette.headGear === 'beret') {
    const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.064, 0.03, 12), gearMat);
    beret.position.set(0.015, 0.49, 0);
    beret.rotation.z = -0.22;
    g.add(beret);
  }

  // Luminous active-turn beacon ring on ground
  if (opts.isActiveTurn) {
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.23, 24), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.015;
    halo.userData.pulseHalo = true;
    g.add(halo);
  }

  return g;
}

export function createZombieMiniature(seedIndex = 0): THREE.Group {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x658059,
    roughness: 0.88,
    metalness: 0.04,
  });
  const ragMat = new THREE.MeshStandardMaterial({
    color: seedIndex % 2 === 0 ? 0x3f2e33 : 0x2d3748,
    roughness: 0.92,
    metalness: 0.04,
  });

  // Base disc
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.115, 0.03, 10),
    new THREE.MeshStandardMaterial({ color: 0x4c0519, roughness: 0.6, metalness: 0.2 })
  );
  base.position.y = 0.015;
  g.add(base);

  // Hunched body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.19, 8), ragMat);
  body.position.set(0, 0.14, 0.015);
  body.rotation.x = 0.25;
  body.castShadow = true;
  g.add(body);

  // Outstretched zombie arms
  for (const ax of [-0.065, 0.065]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.03, 0.13), skinMat);
    arm.position.set(ax, 0.21, 0.075);
    arm.rotation.x = -0.15;
    g.add(arm);
  }

  // Tilted head + eerie glowing eyes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 10), skinMat);
  head.position.set(0.01, 0.28, 0.045);
  head.castShadow = true;
  g.add(head);

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xa3e635,
    emissive: 0x84cc16,
    emissiveIntensity: 1.8,
  });
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.018), eyeMat);
  eyes.position.set(0.01, 0.285, 0.095);
  g.add(eyes);

  g.userData.zombieSwayPhase = seedIndex * 1.37;
  return g;
}

export function createMutantTankMiniature(tankHp: number): THREE.Group {
  const g = new THREE.Group();
  const fleshMat = new THREE.MeshStandardMaterial({
    color: 0x4a1d24,
    roughness: 0.78,
    metalness: 0.08,
  });
  const veinMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.2,
    roughness: 0.4,
  });

  // Heavy cracked plinth
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.23, 0.05, 12),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.5, metalness: 0.35 })
  );
  base.position.y = 0.025;
  g.add(base);

  // Massive hunched torso
  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 1), fleshMat);
  torso.scale.set(1.15, 1.05, 0.95);
  torso.position.set(0, 0.29, 0);
  torso.castShadow = true;
  g.add(torso);

  // Asymmetrical giant smash arm + left arm
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.12), fleshMat);
  rightArm.position.set(0.21, 0.22, 0.06);
  rightArm.rotation.z = -0.22;
  rightArm.castShadow = true;
  g.add(rightArm);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), fleshMat);
  leftArm.position.set(-0.18, 0.24, 0.04);
  leftArm.rotation.z = 0.18;
  g.add(leftArm);

  // Armored head + glowing eyes
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.11), fleshMat);
  head.position.set(0, 0.45, 0.06);
  g.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.02), veinMat);
  visor.position.set(0, 0.46, 0.12);
  g.add(visor);

  // Floating Tank HP pips (1–3)
  const pipCount = Math.max(1, Math.min(3, tankHp));
  for (let i = 0; i < pipCount; i++) {
    const pip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.032, 0.032), veinMat);
    pip.position.set((i - (pipCount - 1) / 2) * 0.11, 0.62, 0);
    g.add(pip);
  }

  g.userData.zombieSwayPhase = 0.4;
  return g;
}

export function createThreatBillboard(zombies: number, tankHp: number): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: createThreatBadgeTexture(zombies + tankHp, tankHp > 0),
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.46, 0.23, 1);
  sprite.position.set(0.46, 0.92, -0.46);
  sprite.renderOrder = 10;
  return sprite;
}

export function createRescueHelicopterModel(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.34,
    metalness: 0.55,
  });
  const rescueStripeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.4,
    metalness: 0.25,
    emissive: 0xef4444,
    emissiveIntensity: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.88,
  });
  const skidMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.8,
  });

  // Landing skids
  for (const sx of [-0.18, 0.18]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.64), skidMat);
    skid.position.set(sx, 0.02, 0.04);
    g.add(skid);
    for (const sz of [-0.14, 0.18]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 6), skidMat);
      strut.position.set(sx * 0.85, 0.09, sz);
      g.add(strut);
    }
  }

  // Fuselage + Rescue stripe + Cockpit canopy
  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.58), hullMat);
  fuselage.position.set(0, 0.24, 0.04);
  fuselage.castShadow = true;
  g.add(fuselage);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.355, 0.055, 0.52), rescueStripeMat);
  stripe.position.set(0, 0.22, 0.04);
  g.add(stripe);

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.22), glassMat);
  cockpit.position.set(0, 0.25, 0.32);
  g.add(cockpit);

  // Tail boom + fin
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.54), hullMat);
  tail.position.set(0, 0.28, -0.46);
  tail.castShadow = true;
  g.add(tail);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.12), rescueStripeMat);
  fin.position.set(0, 0.36, -0.7);
  g.add(fin);

  // Spinning main rotor assembly
  const rotorHub = new THREE.Group();
  rotorHub.position.set(0, 0.42, 0.04);
  rotorHub.userData.spinSpeed = 14;
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.6 });
  const bladeA = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.016, 0.06), bladeMat);
  const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 1.12), bladeMat);
  rotorHub.add(bladeA, bladeB);
  g.add(rotorHub);

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.06, 0.36, -0.7);
  tailRotor.userData.spinXSpeed = 18;
  const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.22, 0.03), bladeMat);
  tailRotor.add(tBlade);
  g.add(tailRotor);

  // Searchlight beacon under nose
  const lightCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.55, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  lightCone.position.set(0, -0.1, 0.4);
  lightCone.rotation.x = -0.35;
  g.add(lightCone);

  return g;
}

export function createImpactBurstRing(colorHex: number): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.42, 24), mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.09;
  return ring;
}
